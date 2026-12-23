import type { FocusTimer } from '../../api/focus';

/** What a signal says; texts in `focus.signal.*`. */
export type FocusSignal = 'rest' | 'back' | 'timeUp' | 'finished' | 'next';

export type FocusEvent = { signal: FocusSignal; at: number };

/** More than ever follow each other without the person (at most 8 short parts, then a rest). */
const MAX_EVENTS = 10;
const WORK_BEFORE_REST_SECONDS = 30 * 60;

/** The task it belongs to, or "free". */
export function focusKey(focus: Pick<FocusTimer, 'taskId'>): string {
  return focus.taskId ?? 'free';
}

export function secondsLeft(focus: FocusTimer, at: number, now: number): number {
  const elapsed = focus.elapsedSeconds + (focus.running ? Math.max(0, now - at) / 1000 : 0);
  return Math.max(0, focus.planSeconds - elapsed);
}

/** The signal at the end of this phase. */
export function endSignal(focus: FocusTimer): FocusSignal {
  if (focus.phase === 'rest') return 'back';
  if (focus.parts < 2) return 'timeUp';
  if (focus.part + 1 >= focus.parts) return focus.taskId ? 'finished' : 'timeUp';
  return focus.restSeconds > 0 ? 'rest' : 'next';
}

/** Same rule as the server's restAfter (server/src/services/focusTimer.ts). */
function restAfter(minutes: number, parts: number, part: number): number {
  const done = part + 1;
  if (done >= parts) return 0;
  const plan = Math.max(60, Math.round((minutes * 60) / parts));
  const inRow = Math.max(1, Math.floor(WORK_BEFORE_REST_SECONDS / plan));
  if (done % inRow !== 0) return 0;
  return Math.min(5, Math.max(3, Math.round((plan * inRow) / 300))) * 60;
}

/**
 * Every signal that comes by itself from now on: the phone schedules them ahead, because the app
 * does not run while it is closed. The chain ends where the timer waits for the person.
 */
export function upcomingSignals(focus: FocusTimer, at: number, now: number): FocusEvent[] {
  const left = secondsLeft(focus, at, now);
  if (!focus.running || left <= 0) return [];
  const events: FocusEvent[] = [];
  let state = focus;
  let time = now + left * 1000;
  while (events.length < MAX_EVENTS) {
    const signal = endSignal(state);
    events.push({ signal, at: time });
    if (signal === 'rest') {
      events.push({ signal: 'back', at: time + state.restSeconds * 1000 });
      break;
    }
    if (signal !== 'next') break;
    const part: number = state.part + 1;
    state = { ...state, part, restSeconds: restAfter(state.minutes, state.parts, part) };
    time += Math.max(60, Math.round((state.minutes * 60) / state.parts)) * 1000;
  }
  return events;
}
