import { createContext, useContext } from 'react';
import type { FocusTimer } from '@/api/focus';
import type { DailyTask } from '@/types/dailyTask';

export type FocusContextValue = {
  focus: FocusTimer | null;
  /** Starts (or opens) the timer of a task. Call from a click. */
  begin: (task: DailyTask) => void;
};

/** null outside the signed-in pages: task rows then show no timer button. */
export const FocusContext = createContext<FocusContextValue | null>(null);

export function useFocusTimer(): FocusContextValue | null {
  return useContext(FocusContext);
}
