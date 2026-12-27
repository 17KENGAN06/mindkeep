export type BodySex = 'male' | 'female';
export type BodyActivity = 'sedentary' | 'light' | 'moderate' | 'high' | 'athlete';

export type NutritionSettings = {
  calorieGoal: number;
  waterGoal: number;
  stepsGoal: number;
  weightGoal: number | null;
  macrosEnabled: boolean;
  bodySex: BodySex | null;
  bodyAge: number | null;
  bodyHeightCm: number | null;
  bodyActivity: BodyActivity | null;
};

export type CalorieEstimateNote =
  | 'targetBelowHealthy'
  | 'targetAboveHealthy'
  | 'bigChange'
  | 'floored';

export type CalorieEstimate = {
  calories: number;
  maintenance: number;
  basal: number;
  mode: 'lose' | 'gain' | 'hold';
  targetWeightKg: number;
  targetBmi: number;
  notes: CalorieEstimateNote[];
};

export type Meal = {
  id: string;
  title: string;
  calories: number;
  protein?: number | null;
  fat?: number | null;
  carbs?: number | null;
  date: string;
  kind?: 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'extra' | null;
  userId: string;
  createdAt: string;
  updatedAt: string;
};

export type WaterDay = {
  date: string;
  glasses: number;
};

export type StepsDay = {
  date: string;
  /** Goal met: ticked by hand, or phone + added steps reached the goal. */
  done: boolean;
  /** The fields below come from newer servers; older responses omit them. */
  manualDone?: boolean;
  /** Steps counted by the phone app (null when the phone sent none). */
  deviceCount?: number | null;
  /** Steps added by hand (treadmill, phone left behind). */
  extraSteps?: number;
  total?: number;
  goalMet?: boolean;
};

export type StepsChange = { done?: boolean; extraSteps?: number };

export type WeightDay = {
  date: string;
  kg: number;
};

export type NutritionDaySummary = {
  date: string;
  calories: number;
  mealCount: number;
  protein?: number;
  fat?: number;
  carbs?: number;
  waterGlasses: number;
  weightKg: number | null;
  overeating: boolean;
  waterMet: boolean;
};

export type MealPlanPeriod = 'week' | 'month';

export type PlannedDish = {
  kind: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  title: string;
  /** Main products with amounts. */
  portion: string;
  calories: number;
  protein: number | null;
  fat: number | null;
  carbs: number | null;
};

export type MealPlanResponse = {
  plan: {
    period: MealPlanPeriod;
    from: string;
    to: string;
    calorieGoal: number;
    wishes: string;
    /** 7 different days from `from`; a month repeats them. */
    days: PlannedDish[][];
  } | null;
  /** What a new menu is made from. */
  basis: {
    calorieGoal: number;
    /** The goal every account starts with, not this person's own. */
    calorieGoalDefault: boolean;
    currentWeightKg: number | null;
    weightGoalKg: number | null;
    minCalories: number;
  };
  /** Menus made this week. */
  quota: { used: number; limit: number; resetsAt: string | null };
};

export type NutritionPeriodResponse = {
  settings: NutritionSettings;
  days: NutritionDaySummary[];
  meals: Meal[];
  water: WaterDay[];
  steps?: StepsDay[];
  weight?: WeightDay[];
  weightTrend?: WeightDay[];
  weightAvg?: number | null;
};

export type MealPlanBasis = MealPlanResponse['basis'];
