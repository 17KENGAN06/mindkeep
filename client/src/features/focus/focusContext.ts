import { createContext, useContext } from 'react';
import type { FocusTimer, FreeTimer } from '@/api/focus';
import type { DailyTask } from '@/types/dailyTask';

export type FocusContextValue = {
  focus: FocusTimer | null;
  /** Starts (or opens) the timer of a task. Call from a click. */
  begin: (task: DailyTask) => void;
  /** Starts a timer without a task. Call from a click. */
  beginFree: (timer: FreeTimer) => void;
  /** Unfolds the running timer. */
  show: () => void;
};

/** null outside the signed-in pages: task rows then show no timer button. */
export const FocusContext = createContext<FocusContextValue | null>(null);

/** Seconds left. Apart from the rest, so only what shows the clock redraws every second. */
export const FocusLeftContext = createContext(0);

export function useFocusLeft(): number {
  return useContext(FocusLeftContext);
}

export function useFocusTimer(): FocusContextValue | null {
  return useContext(FocusContext);
}
