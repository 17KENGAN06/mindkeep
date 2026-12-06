/** Upper bound the server accepts for steps added by hand in one day. */
export const MAX_EXTRA_STEPS = 200000;

/** The goal was reached by counted steps (phone + added), not only by the manual tick. */
export function stepsReachedByCount(
  row: { deviceCount?: number | null; extraSteps?: number },
  goal: number,
): boolean {
  return (row.deviceCount ?? 0) + (row.extraSteps ?? 0) >= goal;
}
