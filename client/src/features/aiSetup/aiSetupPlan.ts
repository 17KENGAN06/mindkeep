import type {
  AiSetupDraft,
  AiSetupHabit,
  AiSetupModule,
  AiSetupNutrition,
  AiSetupTask,
} from '@/types/aiSetup';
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

/** Limits of the server for the steps of one task. */
const STEPS_MAX = 15;
const STEP_TEXT_MAX = 200;

/** Steps as they are saved: the field holds one per line, empty lines and extra ones go. */
export function cleanSteps(steps: string[] | undefined): string[] {
  return (steps ?? [])
    .map((step) => step.trim().slice(0, STEP_TEXT_MAX).trim())
    .filter(Boolean)
    .slice(0, STEPS_MAX);
}

/** How many daily tasks a rule makes in the plan period. */
export function taskOccurrences(task: AiSetupTask, from: string, to: string): number {
  const days = daysOf(from, to);
  if (task.dates.length > 0) return days.filter((day) => task.dates.includes(day)).length;
  if (task.everyDay) return days.length;
  return days.filter((day) => task.weekdays.includes(isoWeekday(day))).length;
}

/** Fields Approve writes (the "-5 kg" change alone writes nothing). */
const SAVED_NUTRITION_KEYS = [
  'calorieGoal',
  'waterGoal',
  'stepsGoal',
  'weightGoalKg',
  'currentWeightKg',
  'bodySex',
  'bodyAge',
  'bodyHeightCm',
  'bodyActivity',
] as const;

export function nutritionHasValues(nutrition: AiSetupNutrition | null): boolean {
  return Boolean(
    nutrition &&
      SAVED_NUTRITION_KEYS.some((key) => nutrition[key] !== null && nutrition[key] !== undefined),
  );
}

/** Same spread as the server for "N times a week" without named days. */
export const SPREAD_WEEKDAYS: Record<number, number[]> = {
  1: [3],
  2: [2, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 4, 5],
  6: [1, 2, 3, 4, 5, 6],
  7: [1, 2, 3, 4, 5, 6, 7],
};

/** A habit the person prefers to keep as a task on its days. */
export function habitToTask(habit: AiSetupHabit): AiSetupTask {
  const everyDay = habit.timesPerWeek >= 7;
  return {
    title: habit.title,
    minutes: habit.minutes ?? 30,
    everyDay,
    weekdays: everyDay ? [] : (SPREAD_WEEKDAYS[habit.timesPerWeek] ?? [1, 3, 5]),
    dates: [],
    time: habit.time,
    note: '',
  };
}

/** Only a task that repeats can become a habit; one on calendar dates is finished and gone. */
export function taskRepeats(task: AiSetupTask): boolean {
  return task.dates.length === 0 && (task.everyDay || task.weekdays.length > 0);
}

/** The person decided to build a habit from a repeated task. */
export function taskToHabit(task: AiSetupTask): AiSetupHabit {
  return {
    title: task.title.trim().slice(0, 70),
    timesPerWeek: task.everyDay ? 7 : task.weekdays.length,
    time: task.time,
    minutes: task.minutes,
  };
}

export function roundKg(value: number): number {
  return Math.round(value * 10) / 10;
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
export type NutritionNumberKey =
  | 'currentWeightKg'
  | 'weightGoalKg'
  | 'calorieGoal'
  | 'stepsGoal'
  | 'waterGoal';

export const NUTRITION_BOUNDS: Record<NutritionNumberKey, [number, number]> = {
  currentWeightKg: [20, 400],
  weightGoalKg: [20, 400],
  calorieGoal: [500, 10000],
  stepsGoal: [1000, 100000],
  waterGoal: [1, 20],
};

export function nutritionOutOfRange(nutrition: AiSetupNutrition | null): boolean {
  if (!nutrition) return false;
  return (Object.keys(NUTRITION_BOUNDS) as NutritionNumberKey[]).some((key) => {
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

const ACTIVITY_FACTOR = { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725, athlete: 1.9 } as const;
const CALORIE_FLOOR = { male: 1500, female: 1200 } as const;

/**
 * Daily calories for the plan, the same formula as the server's calorie calculator
 * (server/src/services/nutrition-profile.ts). Runs locally because the calculator endpoint saves
 * the body profile, and nothing may be saved before Approve. Null while something is missing.
 */
export function planCalories(nutrition: AiSetupNutrition): number | null {
  const { bodySex: sex, bodyAge: age, bodyHeightCm: heightCm, bodyActivity: activity } = nutrition;
  const weight = nutrition.currentWeightKg;
  if (!sex || !age || !heightCm || !activity || weight === null) return null;
  const roundTen = (value: number) => Math.round(value / 10) * 10;
  const basal = Math.round(10 * weight + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161));
  const maintenance = roundTen(basal * ACTIVITY_FACTOR[activity]);
  const delta = (nutrition.weightGoalKg ?? weight) - weight;
  const raw = delta <= -0.5 ? maintenance * 0.85 : delta >= 0.5 ? maintenance * 1.1 : maintenance;
  const floor = Math.max(CALORIE_FLOOR[sex], basal);
  const calories = roundTen(delta <= -0.5 && raw < floor ? floor : raw);
  return Math.min(10_000, Math.max(500, calories));
}
