import type { BodyActivity, BodySex } from '@/types/nutrition';

/** AI setup (server: /api/ai-setup). Sections the AI can plan. */
export type AiSetupModule = 'tasks' | 'habits' | 'nutrition' | 'notes';
export type AiSetupPeriod = 'week' | 'month';

export type AiSetupHabit = {
  title: string;
  /** 1–7; 7 = every day. */
  timesPerWeek: number;
  /** "HH:MM" or null. */
  time: string | null;
  /** Minutes each time, if known (used when the habit is kept as a task). */
  minutes?: number | null;
};

/** A task rule: every day, on weekdays (1 = Mon … 7 = Sun) or on exact dates. */
export type AiSetupTask = {
  title: string;
  minutes: number;
  everyDay: boolean;
  weekdays: number[];
  dates: string[];
  time: string | null;
  note: string;
  /** What to do inside; saved as the steps of the task (older servers leave it out). */
  steps?: string[];
};

export type AiSetupNutrition = {
  calorieGoal: number | null;
  waterGoal: number | null;
  stepsGoal: number | null;
  weightGoalKg: number | null;
  currentWeightKg: number | null;
  /** "Lose 5 kg" = -5; becomes the target once the current weight is known. */
  weightChangeKg: number | null;
  bodySex: BodySex | null;
  bodyAge: number | null;
  bodyHeightCm: number | null;
  bodyActivity: BodyActivity | null;
};

export type AiSetupNote = { title: string; content: string };

export type AiSetupNutritionNumbers = Partial<
  Pick<
    AiSetupNutrition,
    | 'currentWeightKg'
    | 'weightGoalKg'
    | 'calorieGoal'
    | 'stepsGoal'
    | 'waterGoal'
    | 'bodySex'
    | 'bodyAge'
    | 'bodyHeightCm'
    | 'bodyActivity'
  >
>;

/** Answers to the short questions of each section. */
export type AiSetupAnswers = {
  tasks?: { goal: string; deadline: string | null; minutesPerDay: number | null; days: number[] };
  habits?: { items: Array<{ title: string; timesPerWeek: number; time: string | null }> };
  notes?: { why: string; obstacles: string };
};

export type AiSetupPreviewPayload = {
  period: AiSetupPeriod;
  /** First day of a plan made ahead; left out = from today. */
  start?: string;
  modules: AiSetupModule[];
  texts: Record<AiSetupModule, string>;
  nutrition?: AiSetupNutritionNumbers;
  answers?: AiSetupAnswers;
  /** Also answer when nothing can be planned (`cannot`, `wantsMenu`). */
  explain?: boolean;
};

export type AiSetupDraft = {
  period: AiSetupPeriod;
  from: string;
  to: string;
  habits: AiSetupHabit[];
  tasks: AiSetupTask[];
  nutrition: AiSetupNutrition | null;
  notes: AiSetupNote[];
  modulesToEnable: AiSetupModule[];
  /** What the app cannot do, in the AI's words (older servers leave both out). */
  cannot?: string[];
  /** They asked for a menu, which is made in Nutrition. */
  wantsMenu?: boolean;
  /** Last weight saved in the account (older servers leave it out). */
  lastWeightKg?: number | null;
};

export type AiSetupApplyPayload = {
  period: AiSetupPeriod;
  /** The same start as in the preview. */
  start?: string;
  habits: AiSetupHabit[];
  tasks: AiSetupTask[];
  nutrition: AiSetupNutrition | null;
  notes: AiSetupNote[];
  enableModules: AiSetupModule[];
};

export type AiSetupApplyResult = {
  created: { habits: number; tasks: number; notes: number; nutrition: boolean; weight: boolean };
  enabledModules: string[] | null;
};
