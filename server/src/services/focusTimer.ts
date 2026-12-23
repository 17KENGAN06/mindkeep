/** Rules of the task timer, without the database: a part of work, then a rest, then the next part. */
export const REST_SECONDS = 5 * 60;
export const EXTEND_SECONDS = 10 * 60;
/** A timer nobody came back to for this long is closed; its time is kept. */
export const ABANDONED_MS = 12 * 60 * 60_000;

export type FocusPhase = 'work' | 'rest';

export type FocusState = {
  phase: FocusPhase;
  /** Zero-based part being worked on; during a rest, the part that comes next. */
  part: number;
  /** Length of the phase, extensions included. */
  planSeconds: number;
  /** Counted before `runningSince`. */
  doneSeconds: number;
  /** null = paused. */
  runningSince: Date | null;
};

export type TimedTask = {
  minutes: number;
  splitCount: number;
  splitDone: number;
  /** Real seconds per part. */
  partSeconds: number[];
  spentSeconds: number;
};

/** Seconds of this phase so far; never more than planned, so a forgotten timer adds nothing. */
export function elapsedSeconds(state: FocusState, now: Date): number {
  const running = state.runningSince
    ? Math.max(0, Math.floor((now.getTime() - state.runningSince.getTime()) / 1000))
    : 0;
  return Math.min(state.planSeconds, state.doneSeconds + running);
}

export function endsAt(state: FocusState): Date | null {
  if (!state.runningSince) return null;
  return new Date(state.runningSince.getTime() + (state.planSeconds - state.doneSeconds) * 1000);
}

export function isOver(state: FocusState, now: Date): boolean {
  const end = endsAt(state);
  return end !== null && end.getTime() <= now.getTime();
}

export function partsOf(task: Pick<TimedTask, 'splitCount'>): number {
  return Math.max(1, task.splitCount);
}

/** Work on the task's next open part. Time already spent on it counts; if it is used up, 10 minutes more. */
export function startWork(task: TimedTask, now: Date): FocusState {
  const parts = partsOf(task);
  const part = parts > 1 ? Math.min(task.splitDone, parts - 1) : 0;
  const plan = Math.max(60, Math.round((task.minutes * 60) / parts));
  const done = task.partSeconds[part] ?? 0;
  return {
    phase: 'work',
    part,
    planSeconds: plan - done >= 60 ? plan : done + EXTEND_SECONDS,
    doneSeconds: done,
    runningSince: now,
  };
}

export function startRest(nextPart: number, at: Date): FocusState {
  return {
    phase: 'rest',
    part: nextPart,
    planSeconds: REST_SECONDS,
    doneSeconds: 0,
    runningSince: at,
  };
}

export function pause(state: FocusState, now: Date): FocusState {
  return { ...state, doneSeconds: elapsedSeconds(state, now), runningSince: null };
}

export function resume(state: FocusState, now: Date): FocusState {
  return state.runningSince ? state : { ...state, runningSince: now };
}

export function extend(state: FocusState, now: Date): FocusState {
  return {
    ...state,
    doneSeconds: elapsedSeconds(state, now),
    planSeconds: state.planSeconds + EXTEND_SECONDS,
    runningSince: now,
  };
}

/** The task's real time with this phase written in. Safe to repeat: a part is set, not added to. */
export function trackedTime(
  task: Pick<TimedTask, 'partSeconds' | 'spentSeconds'>,
  state: FocusState,
  now: Date,
): Pick<TimedTask, 'partSeconds' | 'spentSeconds'> {
  if (state.phase !== 'work') {
    return { partSeconds: task.partSeconds, spentSeconds: task.spentSeconds };
  }
  const seconds = elapsedSeconds(state, now);
  const before = task.partSeconds[state.part] ?? 0;
  const partSeconds = Array.from(
    { length: Math.max(task.partSeconds.length, state.part + 1) },
    (_, index) =>
      index === state.part ? Math.max(before, seconds) : (task.partSeconds[index] ?? 0),
  );
  return { partSeconds, spentSeconds: task.spentSeconds + Math.max(0, seconds - before) };
}

export function isAbandoned(state: FocusState, updatedAt: Date, now: Date): boolean {
  const last = endsAt(state) ?? updatedAt;
  return now.getTime() - last.getTime() > ABANDONED_MS;
}
