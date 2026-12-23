import type { DailyTask } from '../../types/dailyTask';

/** How far the part in work has got (0–1), so a part stopped halfway shows as begun. */
export function begunShare(task: DailyTask, index: number): number {
  const count = Math.max(1, task.splitCount ?? 1);
  if (task.completed || index !== (task.splitDone ?? 0)) return 0;
  const seconds = task.partSeconds?.[index] ?? 0;
  if (seconds < 30 || task.minutes <= 0) return 0;
  // Never quite full: only a ticked part is.
  return Math.min(0.95, Math.max(0.08, seconds / ((task.minutes * 60) / count)));
}
