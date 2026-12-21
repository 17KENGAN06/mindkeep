/** Inner weather 1..5: 1 storm, 2 rain, 3 cloudy, 4 clear, 5 sunny. */
export type DiaryMood = 1 | 2 | 3 | 4 | 5;

export type DiaryDay = {
  date: string;
  mood: number | null;
  energy: number | null;
  /** 1 light, 2 normal, 3 a lot, 4 too much. */
  load: number | null;
  sleepHours: number | null;
  tags: string[];
  text: string;
  wins: string;
  blockers: string;
  tomorrow: string;
  updatedAt: string;
};

export type DiaryDayPayload = Partial<Omit<DiaryDay, 'date' | 'updatedAt'>>;

export type DiarySummary = {
  goals: { done: number; total: number };
  tasks: {
    total: number;
    done: number;
    important: number;
    importantDone: number;
    minutesPlanned: number;
    minutesDone: number;
  } | null;
  habits: { total: number; done: number } | null;
  reviews: { done: number; due: number } | null;
  nutrition: {
    calories: number;
    calorieGoal: number;
    caloriesMet: boolean;
    water: number;
    waterGoal: number;
    waterMet: boolean;
    steps: number;
    stepsGoal: number;
    stepsMet: boolean;
    weightKg: number | null;
  } | null;
};

export type DiaryDayResponse = {
  date: string;
  today: string;
  day: DiaryDay | null;
  summary: DiarySummary;
};

export type DiaryRangeDay = {
  date: string;
  mood: number | null;
  energy: number | null;
  load: number | null;
  hasText: boolean;
};
