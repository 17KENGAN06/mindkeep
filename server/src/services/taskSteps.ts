import { TASK_STEPS_MAX, taskStepSchema, type TaskStep } from '@/validations/dailyTask.schemas.js';

/** Steps as saved in the JSON column; anything that is not a step is left out. */
export function storedSteps(value: unknown): TaskStep[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, TASK_STEPS_MAX).flatMap((item) => {
    const parsed = taskStepSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

/** The same steps for another day: none of them is done there yet. */
export function restartSteps(value: unknown): TaskStep[] {
  return storedSteps(value).map((step) => ({ ...step, done: false }));
}
