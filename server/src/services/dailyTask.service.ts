import { prisma } from '@/config/prisma.js';
import type {
  BatchCreateDailyTasksInput,
  BulkCreateDailyTasksInput,
  CopyDailyTasksInput,
  CreateDailyTaskInput,
  DailyTaskPeriodQuery,
  TaskToHabitInput,
  UpdateDailyTaskInput,
} from '@/validations/dailyTask.schemas.js';
import { restartSteps, storedSteps } from '@/services/taskSteps.js';
import { AppError } from '@/utils/AppError.js';
import { requireDeleted, requireOwned } from '@/utils/owned.js';
import { todayKeyInTimeZone } from '@/utils/timezone.js';
import { ALL_APP_MODULES, normalizeAppModules } from '@/config/appModules.js';
import { MAX_HABITS } from '@/validations/rhythm.schemas.js';
import { FREE_LIMITS } from '@/config/entitlements.js';
import type { AppLocale } from '@/services/emailCopy.js';
import {
  assertCreateCount,
  assertCreateLimit,
  freeVisibleIds,
  idIn,
  maybeCapMonthly,
} from '@/services/entitlements.service.js';
import { focusService } from '@/services/focus.service.js';
import { divideTime } from '@/services/focusTimer.js';
import { notificationService } from '@/services/notificationService.js';

function parseDateOnly(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!, 12, 0, 0));
}

function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function periodRange(query: DailyTaskPeriodQuery): { from: Date; to: Date } {
  if (query.view === 'year') {
    return {
      from: new Date(Date.UTC(query.year, 0, 1, 0, 0, 0)),
      to: new Date(Date.UTC(query.year + 1, 0, 1, 0, 0, 0)),
    };
  }

  const month = query.month ?? 1;
  return {
    from: new Date(Date.UTC(query.year, month - 1, 1, 0, 0, 0)),
    to: new Date(Date.UTC(query.year, month, 1, 0, 0, 0)),
  };
}

/** "Today" in the account timezone (not UTC), so overdue tasks flip at the user's local midnight. */
async function todayKeyForUser(userId: string): Promise<string> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } });
  return todayKeyInTimeZone(user?.timezone || 'Europe/Helsinki');
}

export class DailyTaskService {
  private serialize(task: {
    id: string;
    title: string;
    minutes: number;
    date: Date;
    completed: boolean;
    completedAt: Date | null;
    note: string;
    splitCount: number;
    splitDone: number;
    important: boolean;
    spentSeconds: number;
    partSeconds: number[];
    details: string;
    steps: unknown;
    userId: string;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      ...task,
      date: toDateKey(task.date),
      splitCount: Math.max(1, task.splitCount ?? 1),
      splitDone: Math.max(0, task.splitDone ?? 0),
      important: Boolean(task.important),
      steps: storedSteps(task.steps),
    };
  }

  async listByPeriod(userId: string, query: DailyTaskPeriodQuery) {
    const { from, to } = periodRange(query);
    const tasks = await maybeCapMonthly(
      userId,
      FREE_LIMITS.tasksPerMonth,
      await prisma.dailyTask.findMany({
        where: { userId, date: { gte: from, lt: to } },
        // Ticking a task must not move it: no `completed` here. Tasks added together (list import,
        // copy day) share createdAt, so the id (cuid, increasing in creation order) breaks ties.
        orderBy: [{ date: 'asc' }, { important: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
      }),
      (task) => task.date,
      (task) => task.createdAt.getTime(),
    );

    const today = await todayKeyForUser(userId);
    const daysMap = new Map<
      string,
      {
        date: string;
        total: number;
        overdue: number;
        pending: number;
        completed: number;
        important: number;
        minutes: number;
        minutesDone: number;
      }
    >();

    for (const task of tasks) {
      const key = toDateKey(task.date);
      const bucket = daysMap.get(key) ?? {
        date: key,
        total: 0,
        overdue: 0,
        pending: 0,
        completed: 0,
        important: 0,
        minutes: 0,
        minutesDone: 0,
      };
      bucket.total += 1;
      bucket.minutes += task.minutes;
      if (task.important && !task.completed) {
        bucket.important += 1;
      }
      if (task.completed) {
        bucket.completed += 1;
        bucket.minutesDone += task.minutes;
      } else if (key < today) {
        bucket.overdue += 1;
      } else {
        bucket.pending += 1;
      }
      daysMap.set(key, bucket);
    }

    const days = [...daysMap.values()].sort((a, b) => a.date.localeCompare(b.date));

    const totals = {
      total: tasks.length,
      completed: tasks.filter((task) => task.completed).length,
      pending: tasks.filter((task) => !task.completed && toDateKey(task.date) >= today).length,
      overdue: tasks.filter((task) => !task.completed && toDateKey(task.date) < today).length,
      minutes: tasks.reduce((sum, task) => sum + task.minutes, 0),
      minutesDone: tasks
        .filter((task) => task.completed)
        .reduce((sum, task) => sum + task.minutes, 0),
    };

    const byMonth = Array.from({ length: 12 }, (_, index) => ({
      month: index + 1,
      total: 0,
      completed: 0,
      pending: 0,
      overdue: 0,
      minutes: 0,
      minutesDone: 0,
    }));

    if (query.view === 'year') {
      for (const task of tasks) {
        const monthIndex = task.date.getUTCMonth();
        const bucket = byMonth[monthIndex]!;
        const key = toDateKey(task.date);
        bucket.total += 1;
        bucket.minutes += task.minutes;
        if (task.completed) {
          bucket.completed += 1;
          bucket.minutesDone += task.minutes;
        } else if (key < today) {
          bucket.overdue += 1;
        } else {
          bucket.pending += 1;
        }
      }
    }

    return {
      period: {
        view: query.view,
        year: query.year,
        month: query.view === 'month' ? (query.month ?? null) : null,
        from: from.toISOString(),
        to: to.toISOString(),
      },
      totals,
      days,
      byMonth: query.view === 'year' ? byMonth : [],
      tasks: tasks.map((task) => this.serialize(task)),
    };
  }

  async listByDay(userId: string, date: string) {
    const day = parseDateOnly(date);
    const next = new Date(day);
    next.setUTCDate(next.getUTCDate() + 1);

    const visibleIds = await freeVisibleIds(userId, 'tasks', { dateKey: date });
    const tasks = await prisma.dailyTask.findMany({
      where: { userId, date: { gte: day, lt: next }, ...idIn(visibleIds) },
      orderBy: [{ important: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });

    return {
      date,
      tasks: tasks.map((task) => this.serialize(task)),
      totals: {
        total: tasks.length,
        completed: tasks.filter((task) => task.completed).length,
        pending: tasks.filter((task) => !task.completed).length,
        minutes: tasks.reduce((sum, task) => sum + task.minutes, 0),
        minutesDone: tasks
          .filter((task) => task.completed)
          .reduce((sum, task) => sum + task.minutes, 0),
      },
    };
  }

  async create(userId: string, input: CreateDailyTaskInput) {
    await assertCreateLimit(userId, 'tasks', { dateKey: input.date });
    const task = await prisma.dailyTask.create({
      data: {
        userId,
        title: input.title,
        minutes: input.minutes,
        date: parseDateOnly(input.date),
        note: input.note ?? '',
      },
    });
    return this.serialize(task);
  }

  async bulkCreate(userId: string, input: BulkCreateDailyTasksInput) {
    await assertCreateCount(userId, 'tasks', input.tasks.length, { dateKey: input.date });
    const date = parseDateOnly(input.date);
    const result = await prisma.dailyTask.createMany({
      data: input.tasks.map((task) => ({
        userId,
        title: task.title,
        minutes: task.minutes,
        date,
        note: '',
      })),
    });
    return { created: result.count };
  }

  /** Tasks on different days in one go (AI planner). Free-plan monthly caps are checked per month. */
  async batchCreate(userId: string, input: BatchCreateDailyTasksInput) {
    const byMonth = new Map<string, number>();
    for (const task of input.tasks) {
      const key = task.date.slice(0, 7);
      byMonth.set(key, (byMonth.get(key) ?? 0) + 1);
    }
    for (const [monthKey, add] of byMonth) {
      await assertCreateCount(userId, 'tasks', add, { dateKey: `${monthKey}-01` });
    }

    const result = await prisma.dailyTask.createMany({
      data: input.tasks.map((task) => ({
        userId,
        title: task.title,
        minutes: task.minutes,
        date: parseDateOnly(task.date),
        note: task.note ?? '',
      })),
    });
    return { created: result.count };
  }

  async copyDay(userId: string, input: CopyDailyTasksInput) {
    const targets = input.to.filter((date) => date !== input.from);
    if (targets.length === 0) {
      throw new AppError('Pick at least one other day', {
        statusCode: 400,
        code: 'COPY_NO_DAYS',
      });
    }

    const sourceDay = parseDateOnly(input.from);
    const sourceNext = new Date(sourceDay);
    sourceNext.setUTCDate(sourceNext.getUTCDate() + 1);
    const sourceTasks = await prisma.dailyTask.findMany({
      where: { userId, date: { gte: sourceDay, lt: sourceNext } },
      orderBy: [{ createdAt: 'asc' }],
    });

    if (sourceTasks.length === 0) {
      throw new AppError('No tasks to copy', {
        statusCode: 400,
        code: 'COPY_EMPTY',
      });
    }

    const byMonth = new Map<string, number>();
    for (const date of targets) {
      const key = date.slice(0, 7);
      byMonth.set(key, (byMonth.get(key) ?? 0) + sourceTasks.length);
    }
    for (const [monthKey, add] of byMonth) {
      await assertCreateCount(userId, 'tasks', add, { dateKey: `${monthKey}-01` });
    }

    const result = await prisma.dailyTask.createMany({
      data: targets.flatMap((date) =>
        sourceTasks.map((task) => ({
          userId,
          title: task.title,
          minutes: task.minutes,
          date: parseDateOnly(date),
          note: task.note,
          details: task.details,
          steps: restartSteps(task.steps),
          important: task.important,
          splitCount: Math.max(1, task.splitCount ?? 1),
          splitDone: 0,
          completed: false,
          completedAt: null,
        })),
      ),
    });
    return { created: result.count };
  }

  async update(userId: string, id: string, input: UpdateDailyTaskInput, locale: AppLocale = 'en') {
    if (
      input.splitCount !== undefined ||
      input.splitDone !== undefined ||
      input.completed !== undefined ||
      input.clearTime
    ) {
      await focusService.release(userId, id);
    }
    const existing = requireOwned(
      await prisma.dailyTask.findFirst({ where: { id, userId } }),
      'Task not found',
      'DAILY_TASK_NOT_FOUND',
    );

    let splitCount = existing.splitCount ?? 1;
    let splitDone = existing.splitDone ?? 0;
    let completed = existing.completed;
    let partSeconds = existing.partSeconds;

    if (input.splitCount !== undefined) {
      splitCount = input.splitCount;
      splitDone = Math.min(splitDone, splitCount);
      if (splitCount === 1) {
        splitDone = completed ? 1 : 0;
      } else if (completed) {
        splitDone = splitCount;
      }
      // Other parts now: the time worked is laid out over them, so the timer goes on from there.
      if (splitCount !== existing.splitCount && existing.spentSeconds > 0) {
        const divided = divideTime({
          minutes: input.minutes ?? existing.minutes,
          splitCount,
          spentSeconds: existing.spentSeconds,
        });
        partSeconds = divided.partSeconds;
        if (splitCount > 1 && !completed) splitDone = divided.splitDone;
      }
    }

    if (input.splitDone !== undefined) {
      splitDone = Math.min(Math.max(0, input.splitDone), splitCount);
      if (splitCount > 1) {
        completed = splitDone >= splitCount;
      }
    }

    if (input.completed !== undefined) {
      completed = input.completed;
      if (splitCount > 1) {
        splitDone = completed ? splitCount : 0;
      }
    }

    // Moving to another month counts against that month's free cap, like a new task there.
    const movedDate = input.date !== undefined && input.date !== toDateKey(existing.date) ? input.date : null;
    if (movedDate && movedDate.slice(0, 7) !== toDateKey(existing.date).slice(0, 7)) {
      await assertCreateCount(userId, 'tasks', 1, { dateKey: movedDate });
    }

    const task = await prisma.dailyTask.update({
      where: { id },
      data: {
        ...(movedDate ? { date: parseDateOnly(movedDate) } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.minutes !== undefined ? { minutes: input.minutes } : {}),
        ...(input.note !== undefined ? { note: input.note } : {}),
        ...(input.details !== undefined ? { details: input.details } : {}),
        ...(input.steps !== undefined ? { steps: input.steps } : {}),
        ...(input.important !== undefined ? { important: input.important } : {}),
        splitCount,
        splitDone,
        partSeconds: input.clearTime ? [] : partSeconds,
        ...(input.clearTime ? { spentSeconds: 0 } : {}),
        completed,
        completedAt: completed
          ? existing.completed && existing.completedAt
            ? existing.completedAt
            : new Date()
          : null,
      },
    });

    await notificationService.syncTaskNotification(task, locale);
    return this.serialize(task);
  }

  /**
   * The person decided to make this task a habit. It moves: the habit is created, and the task with
   * its unfinished copies from today on leaves the planner. Finished ones stay as history.
   */
  async toHabit(userId: string, id: string, input: TaskToHabitInput) {
    const task = requireOwned(
      await prisma.dailyTask.findFirst({ where: { id, userId } }),
      'Task not found',
      'DAILY_TASK_NOT_FOUND',
    );
    const title = task.title.slice(0, 80).trim();
    const existing = await prisma.habit.findFirst({
      where: { userId, isActive: true, title },
    });
    if (!existing) {
      await assertCreateLimit(userId, 'habits');
      if ((await prisma.habit.count({ where: { userId, isActive: true } })) >= MAX_HABITS) {
        throw new AppError(`You can track up to ${MAX_HABITS} habits.`, {
          statusCode: 400,
          code: 'HABIT_LIMIT',
        });
      }
    }
    const [today, account] = await Promise.all([
      todayKeyForUser(userId),
      prisma.user.findUnique({
        where: { id: userId },
        select: { onboardingCompletedAt: true, enabledModules: true },
      }),
    ]);
    const stored = normalizeAppModules(account?.enabledModules);
    const modules = stored.length > 0 ? stored : ALL_APP_MODULES;

    return prisma.$transaction(async (tx) => {
      const habit =
        existing ??
        (await tx.habit.create({ data: { userId, title, targetPerWeek: input.timesPerWeek } }));
      const removed = await tx.dailyTask.deleteMany({
        where: {
          userId,
          completed: false,
          OR: [{ id }, { title: task.title, date: { gte: parseDateOnly(today) } }],
        },
      });
      if (account?.onboardingCompletedAt && !modules.includes('habits')) {
        await tx.user.update({
          where: { id: userId },
          data: { enabledModules: normalizeAppModules([...modules, 'habits']) },
        });
      }
      return { habit, removedTasks: removed.count };
    });
  }

  async remove(userId: string, id: string) {
    const result = await prisma.dailyTask.deleteMany({ where: { id, userId } });
    requireDeleted(result.count, 'Task not found', 'DAILY_TASK_NOT_FOUND');
    return { success: true };
  }
}

export const dailyTaskService = new DailyTaskService();
