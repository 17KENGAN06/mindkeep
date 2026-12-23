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
    /** Real time by the task timer; absent from older servers. */
    minutesTracked?: number;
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

export type DiaryDayFact = {
  date: string;
  minutes: number;
  minutesPlanned: number;
  tasksDone: number;
  goalsDone: number;
  goalsTotal: number;
  mood: number | null;
  energy: number | null;
  load: number | null;
};

export type DiaryOverload = {
  kind: 'tired' | 'heavy';
  streak: number;
  from: string;
  to: string;
  minutes: number;
  tasksDone: number;
  normMinutes: number | null;
  percentAbove: number | null;
  energyUsual: number | null;
  energyNow: number | null;
};

export type DiaryWeek = {
  from: string;
  to: string;
  goalsDone: number;
  goalsTotal: number;
  tasksDone: number;
  minutes: number;
  marked: number;
  moodAvg: number | null;
  energyAvg: number | null;
  moods: number[];
  bestDay: string | null;
};

export type DiaryInsights = {
  today: string;
  date: string;
  normMinutes: number | null;
  days: DiaryDayFact[];
  overload: DiaryOverload | null;
  weeks: { last: DiaryWeek; previous: DiaryWeek };
  checkins: number;
  /** Older servers leave these out. */
  patterns?: DiaryPatterns;
  todayHint?: DiaryTodayHint | null;
};

export type DiaryWeekdayPattern = {
  /** 1 = Monday … 7 = Sunday. */
  weekday: number;
  energy: number | null;
  mood: number | null;
  samples: number;
};

/** What the diary says about weekdays (13 weeks); advice only once `ready`. */
export type DiaryPatterns = {
  checkins: number;
  ready: boolean;
  usualEnergy: number | null;
  usualMood: number | null;
  weekdays: DiaryWeekdayPattern[];
  lowEnergyWeekdays: number[];
  bestWeekday: number | null;
};

export type DiaryTodayHint =
  | { kind: 'afterHeavy'; minutes: number; normMinutes: number | null }
  | { kind: 'lowEnergyDay'; weekday: number; energy: number; usualEnergy: number }
  | { kind: 'goodDay'; weekday: number };
