/** AI setup (server: /api/ai-setup). Sections the AI can plan. */
export type AiSetupModule = 'tasks' | 'habits' | 'nutrition' | 'notes';
export type AiSetupPeriod = 'week' | 'month';

export type AiSetupHabit = {
  title: string;
  /** 1–7; 7 = every day. */
  timesPerWeek: number;
  /** "HH:MM" or null. */
  time: string | null;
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
};

export type AiSetupNutrition = {
  calorieGoal: number | null;
  waterGoal: number | null;
  stepsGoal: number | null;
  weightGoalKg: number | null;
  currentWeightKg: number | null;
};

export type AiSetupNote = { title: string; content: string };

export type AiSetupNutritionNumbers = Partial<
  Pick<AiSetupNutrition, 'currentWeightKg' | 'weightGoalKg' | 'calorieGoal' | 'stepsGoal' | 'waterGoal'>
>;

export type AiSetupPreviewPayload = {
  period: AiSetupPeriod;
  modules: AiSetupModule[];
  texts: Record<AiSetupModule, string>;
  nutrition?: AiSetupNutritionNumbers;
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
};

export type AiSetupApplyPayload = {
  period: AiSetupPeriod;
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
