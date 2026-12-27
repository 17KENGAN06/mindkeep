import type { DailyTask, TaskStep } from '@/types/dailyTask';

/** The same limits as on the server (validations/dailyTask.schemas.ts). */
export const TASK_STEPS_MAX = 50;
export const TASK_STEP_TEXT_MAX = 200;
export const TASK_DETAILS_MAX = 5000;

let made = 0;

export function newStep(text: string): TaskStep {
  made += 1;
  const id = `${Date.now().toString(36)}-${made}-${Math.random().toString(36).slice(2, 8)}`;
  return { id, text: text.trim().slice(0, TASK_STEP_TEXT_MAX), done: false };
}

/** What goes to the server: a step emptied while it is being retyped is left out. */
export function savedSteps(steps: TaskStep[]): TaskStep[] {
  return steps
    .map((step) => ({ ...step, text: step.text.trim() }))
    .filter((step) => step.text !== '');
}

export function moveStep(steps: TaskStep[], from: number, to: number): TaskStep[] {
  if (from === to || !steps[from] || to < 0 || to >= steps.length) return steps;
  const next = [...steps];
  const [step] = next.splice(from, 1);
  next.splice(to, 0, step!);
  return next;
}

export function stepProgress(task: Pick<DailyTask, 'steps'>) {
  const steps = task.steps ?? [];
  return { total: steps.length, done: steps.filter((step) => step.done).length };
}
