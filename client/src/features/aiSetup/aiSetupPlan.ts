import type { AiSetupDraft, AiSetupModule, AiSetupNutrition, AiSetupTask } from '@/types/aiSetup';
import { shiftDateKey } from '@/utils/date';

/** ISO weekday of a YYYY-MM-DD key: 1 = Monday … 7 = Sunday. */
export function isoWeekday(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const day = new Date(Date.UTC(y!, m! - 1, d!, 12)).getUTCDay();
  return day === 0 ? 7 : day;
}

export function daysOf(from: string, to: string): string[] {
  const days: string[] = [];
  for (let key = from; key <= to && days.length < 62; key = shiftDateKey(key, 1)) days.push(key);
  return days;
}

/** How many daily tasks a rule makes in the plan period. */
export function taskOccurrences(task: AiSetupTask, from: string, to: string): number {
  const days = daysOf(from, to);
  if (task.dates.length > 0) return days.filter((day) => task.dates.includes(day)).length;
  if (task.everyDay) return days.length;
  return days.filter((day) => task.weekdays.includes(isoWeekday(day))).length;
}

export function nutritionHasValues(nutrition: AiSetupNutrition | null): boolean {
  return Boolean(nutrition && Object.values(nutrition).some((value) => value !== null));
}

/** Sections that will get data on Approve. */
export function savedModules(draft: AiSetupDraft): AiSetupModule[] {
  const modules: AiSetupModule[] = [];
  if (draft.tasks.length > 0) modules.push('tasks');
  if (draft.habits.length > 0) modules.push('habits');
  if (nutritionHasValues(draft.nutrition)) modules.push('nutrition');
  if (draft.notes.length > 0) modules.push('notes');
  return modules;
}

/** Allowed range of each nutrition number (same as the server). */
export const NUTRITION_BOUNDS: Record<keyof AiSetupNutrition, [number, number]> = {
  currentWeightKg: [20, 400],
  weightGoalKg: [20, 400],
  calorieGoal: [500, 10000],
  stepsGoal: [1000, 100000],
  waterGoal: [1, 20],
};

export function nutritionOutOfRange(nutrition: AiSetupNutrition | null): boolean {
  if (!nutrition) return false;
  return (Object.keys(NUTRITION_BOUNDS) as (keyof AiSetupNutrition)[]).some((key) => {
    const value = nutrition[key];
    const [min, max] = NUTRITION_BOUNDS[key];
    return value !== null && (value < min || value > max);
  });
}

/** True when Approve must stay off: nothing to save, or a row is not filled in correctly. */
export function planIsEmpty(draft: AiSetupDraft): boolean {
  if (nutritionOutOfRange(draft.nutrition)) return true;
  const tasksOk = draft.tasks.every(
    (task) => task.title.trim() && (task.everyDay || task.weekdays.length > 0 || task.dates.length > 0),
  );
  const habitsOk = draft.habits.every((habit) => habit.title.trim());
  const notesOk = draft.notes.every((note) => note.title.trim() && note.content.trim());
  return savedModules(draft).length === 0 || !tasksOk || !habitsOk || !notesOk;
}
