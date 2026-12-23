import { createContext, useContext } from 'react';
import type { FocusTimer } from '../../api/focus';
import type { DailyTask } from '../../types/dailyTask';

export type FocusContextValue = {
  focus: FocusTimer | null;
  /** Starts (or opens) the timer of a task. */
  begin: (task: DailyTask) => void;
  /** Opens the settings of a timer without a task. */
  setup: () => void;
  /** Unfolds the running timer. */
  show: () => void;
};

/** null outside the signed-in app: task rows then show no timer button. */
export const FocusContext = createContext<FocusContextValue | null>(null);

/** Seconds left. Apart from the rest, so only what shows the clock redraws every second. */
export const FocusLeftContext = createContext(0);

export function useFocusLeft(): number {
  return useContext(FocusLeftContext);
}

export function useFocusTimer(): FocusContextValue | null {
  return useContext(FocusContext);
}

let opener: (() => void) | null = null;
let openPending = false;

/** A tapped signal opens the timer, also when the tap has just started the app. */
export function requestFocusScreen(): void {
  if (opener) opener();
  else openPending = true;
}

export function onFocusScreenRequest(open: () => void): () => void {
  opener = open;
  if (openPending) open();
  openPending = false;
  return () => {
    opener = null;
  };
}
