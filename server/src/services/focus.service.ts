import type { DailyTask, TaskFocus } from '@prisma/client';
import { prisma } from '@/config/prisma.js';
import {
  elapsedSeconds,
  endsAt,
  extend,
  isAbandoned,
  isOver,
  partsOf,
  pause,
  resume,
  startRest,
  startWork,
  trackedTime,
  type FocusState,
} from '@/services/focusTimer.js';
import { notificationService } from '@/services/notificationService.js';
import { AppError } from '@/utils/AppError.js';
import { requireOwned } from '@/utils/owned.js';
import type { FocusActionInput } from '@/validations/focus.schemas.js';

type ActiveFocus = TaskFocus & { task: DailyTask };

/** Shown once when the last part (or an undivided task) is done. */
export type FocusReport = {
  taskId: string;
  title: string;
  minutes: number;
  spentSeconds: number;
  partSeconds: number[];
};

class StaleFocusError extends Error {}

function stateOf(focus: TaskFocus): FocusState {
  return {
    phase: focus.phase === 'rest' ? 'rest' : 'work',
    part: focus.part,
    planSeconds: focus.planSeconds,
    doneSeconds: focus.doneSeconds,
    runningSince: focus.runningSince,
  };
}

const toRow = (state: FocusState) => ({ ...state, endsAt: endsAt(state), signalled: false });

function load(userId: string): Promise<ActiveFocus | null> {
  return prisma.taskFocus.findUnique({ where: { userId }, include: { task: true } });
}

function serialize(focus: ActiveFocus, now: Date) {
  const state = stateOf(focus);
  const { task } = focus;
  const tracked = trackedTime(task, state, now);
  return {
    rev: focus.rev,
    taskId: task.id,
    title: task.title,
    minutes: task.minutes,
    parts: partsOf(task),
    partsDone: partsOf(task) > 1 ? task.splitDone : 0,
    phase: state.phase,
    part: state.part,
    planSeconds: state.planSeconds,
    elapsedSeconds: elapsedSeconds(state, now),
    running: state.runningSince !== null,
    partSeconds: tracked.partSeconds,
    spentSeconds: tracked.spentSeconds,
  };
}

/**
 * Moves the timer on and writes the time to the task, in one step. The revision guards it: when two
 * tabs (or the server's own clock) act at once, the second one changes nothing.
 */
async function commit(
  focus: ActiveFocus,
  next: FocusState | null,
  task: Partial<
    Pick<DailyTask, 'partSeconds' | 'spentSeconds' | 'splitDone' | 'completed' | 'completedAt'>
  >,
): Promise<DailyTask> {
  return prisma.$transaction(async (tx) => {
    const where = { userId: focus.userId, rev: focus.rev, taskId: focus.taskId };
    const { count } = next
      ? await tx.taskFocus.updateMany({ where, data: { ...toRow(next), rev: focus.rev + 1 } })
      : await tx.taskFocus.deleteMany({ where });
    if (count === 0) throw new StaleFocusError();
    return tx.dailyTask.update({ where: { id: focus.taskId }, data: task });
  });
}

/** The current part is finished: time saved, part ticked, then a rest or the end of the task. */
async function finishPart(focus: ActiveFocus, at: Date): Promise<FocusReport | null> {
  const { task } = focus;
  const parts = partsOf(task);
  const tracked = trackedTime(task, stateOf(focus), at);
  const splitDone = parts > 1 ? Math.min(parts, focus.part + 1) : 1;
  const completed = splitDone >= parts;
  const saved = await commit(focus, completed ? null : startRest(splitDone, at), {
    ...tracked,
    splitDone,
    ...(completed ? { completed: true, completedAt: at } : {}),
  });
  if (!completed) return null;
  await notificationService.syncTaskNotification(saved, 'en');
  return {
    taskId: saved.id,
    title: saved.title,
    minutes: saved.minutes,
    spentSeconds: saved.spentSeconds,
    partSeconds: saved.partSeconds,
  };
}

/** Catches up with the clock: a part that ended while nobody looked is ticked at the time it ended. */
async function settle(
  focus: ActiveFocus,
  now: Date,
): Promise<{ focus: ActiveFocus | null; report: FocusReport | null; moved: boolean }> {
  const state = stateOf(focus);
  const { task, userId } = focus;
  if (state.phase === 'work' && partsOf(task) > 1 && isOver(state, now)) {
    const report = await finishPart(focus, endsAt(state)!);
    const next = await load(userId);
    if (next && isAbandoned(stateOf(next), next.updatedAt, now)) {
      await commit(next, null, {});
      return { focus: null, report, moved: true };
    }
    return { focus: next, report, moved: true };
  }
  if (isAbandoned(state, focus.updatedAt, now)) {
    await commit(focus, null, trackedTime(task, state, now));
    return { focus: null, report: null, moved: true };
  }
  return { focus, report: null, moved: false };
}

async function withRetry<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!(error instanceof StaleFocusError)) throw error;
    return run();
  }
}

async function respond(userId: string, now: Date, report: FocusReport | null = null) {
  const focus = await load(userId);
  return { focus: focus ? serialize(focus, now) : null, report };
}

export const focusService = {
  async get(userId: string, now: Date = new Date()) {
    return withRetry(async () => {
      const focus = await load(userId);
      if (!focus) return { focus: null, report: null };
      const settled = await settle(focus, now);
      return {
        focus: settled.focus ? serialize(settled.focus, now) : null,
        report: settled.report,
      };
    });
  },

  async act(userId: string, input: FocusActionInput, now: Date = new Date()) {
    if (input.action === 'start') return this.start(userId, input, now);
    return withRetry(async () => {
      const loaded = await load(userId);
      if (!loaded) return { focus: null, report: null };
      const { focus, report, moved } = await settle(loaded, now);
      // The button was pressed for a phase that is over already: show where things stand.
      if (!focus || moved || focus.rev !== input.rev) return respond(userId, now, report);

      const state = stateOf(focus);
      const tracked = trackedTime(focus.task, state, now);
      switch (input.action) {
        case 'pause':
          // Nothing left to pause once the time is up; a rest simply runs.
          if (state.phase === 'work' && state.runningSince && !isOver(state, now)) {
            await commit(focus, pause(state, now), tracked);
          }
          break;
        case 'resume':
          if (!state.runningSince) await commit(focus, resume(state, now), {});
          break;
        case 'extend':
          await commit(focus, extend(state, now), tracked);
          break;
        case 'done':
          if (state.phase === 'work') return respond(userId, now, await finishPart(focus, now));
          break;
        case 'next':
          if (state.phase === 'rest') await commit(focus, startWork(focus.task, now), {});
          break;
        case 'seen':
          // An open page rang already: no push for this end.
          if (isOver(state, now)) {
            await prisma.taskFocus.updateMany({
              where: { userId, rev: focus.rev },
              data: { signalled: true },
            });
          }
          break;
        case 'stop':
          await commit(focus, null, tracked);
          break;
      }
      return respond(userId, now);
    });
  },

  async start(userId: string, input: Extract<FocusActionInput, { action: 'start' }>, now: Date) {
    const task = requireOwned(
      await prisma.dailyTask.findFirst({ where: { id: input.taskId, userId } }),
      'Task not found',
      'DAILY_TASK_NOT_FOUND',
    );
    if (task.completed) {
      throw new AppError('This task is done already', { statusCode: 409, code: 'FOCUS_TASK_DONE' });
    }
    return withRetry(async () => {
      const current = await load(userId);
      if (current?.taskId === task.id) {
        const { focus } = await settle(current, now);
        if (focus) {
          const state = stateOf(focus);
          if (!state.runningSince) await commit(focus, resume(state, now), {});
          return respond(userId, now);
        }
      } else if (current) {
        // One timer at a time: the other task keeps its time.
        await commit(current, null, trackedTime(current.task, stateOf(current), now));
      }
      const fresh = await prisma.dailyTask.findUniqueOrThrow({ where: { id: task.id } });
      if (fresh.completed) return respond(userId, now);
      const row = {
        taskId: task.id,
        deviceId: input.deviceId ?? null,
        ...toRow(startWork(fresh, now)),
      };
      await prisma.taskFocus.upsert({
        where: { userId },
        // A start value of its own, so a press from an older timer never fits this one.
        create: { userId, ...row, rev: Math.floor(now.getTime() / 1000) },
        update: { ...row, rev: { increment: 1 } },
      });
      return respond(userId, now);
    });
  },

  /** The task's parts or state are changed by hand: its timer stops first, the time is kept. */
  async release(userId: string, taskId: string, now: Date = new Date()): Promise<void> {
    await withRetry(async () => {
      const focus = await load(userId);
      if (focus?.taskId !== taskId) return;
      await commit(focus, null, trackedTime(focus.task, stateOf(focus), now));
    });
  },

  /** For the push job: moves an expired timer on; says what to tell the person, if anything. */
  async signal(userId: string, now: Date) {
    const focus = await load(userId);
    if (!focus || focus.signalled || !isOver(stateOf(focus), now)) return null;
    const endedAt = endsAt(stateOf(focus))!;
    const base = { title: focus.task.title, deviceId: focus.deviceId, endedAt };
    const settled = await settle(focus, now);
    if (settled.report) return { ...base, kind: 'finished' as const };
    if (!settled.focus) return null;
    if (settled.moved) return { ...base, kind: 'rest' as const };
    const { count } = await prisma.taskFocus.updateMany({
      where: { userId, rev: focus.rev, signalled: false },
      data: { signalled: true },
    });
    if (count === 0) return null;
    return { ...base, kind: focus.phase === 'rest' ? ('back' as const) : ('timeUp' as const) };
  },

  isStale: (error: unknown) => error instanceof StaleFocusError,
};
