import { prisma } from '@/config/prisma.js';
import { ALL_APP_MODULES, normalizeAppModules, type AppModule } from '@/config/appModules.js';
import { AppError } from '@/utils/AppError.js';
import { getDayBoundsForDateKey, todayKeyInTimeZone } from '@/utils/timezone.js';
import type { DiaryRangeQuery, UpsertDiaryDayInput } from '@/validations/diary.schemas.js';

/**
 * Diary: one page per day. The page keeps what the user marks by hand (inner weather, energy,
 * load, sleep, tags, own words); the "done today" summary is built from tasks, habits, reviews
 * and nutrition each time it is read, so it always matches those sections.
 */

function parseDateOnly(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!, 12, 0, 0));
}

function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addUtcDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

/** Same rule as the rest of the app: an empty list means every section is on. */
function enabledModules(stored: string[]): Set<AppModule> {
  const modules = normalizeAppModules(stored);
  return new Set(modules.length > 0 ? modules : ALL_APP_MODULES);
}

type DiaryRow = {
  date: Date;
  mood: number | null;
  energy: number | null;
  load: number | null;
  sleepHours: number | null;
  tags: string[];
  text: string;
  wins: string;
  blockers: string;
  tomorrow: string;
  updatedAt: Date;
};

export function serializeDiaryDay(row: DiaryRow) {
  return {
    date: toDateKey(row.date),
    mood: row.mood,
    energy: row.energy,
    load: row.load,
    sleepHours: row.sleepHours,
    tags: row.tags,
    text: row.text,
    wins: row.wins,
    blockers: row.blockers,
    tomorrow: row.tomorrow,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export type DiarySummaryInput = {
  modules: Set<AppModule>;
  tasks: {
    completed: boolean;
    minutes: number;
    important: boolean;
    splitCount: number;
    splitDone: number;
  }[];
  habits: { targetPerWeek: number; done: boolean }[];
  reviews: { done: number; due: number };
  nutrition: {
    calories: number;
    meals: number;
    calorieGoal: number;
    water: number;
    waterGoal: number;
    steps: number;
    stepsGoal: number;
    stepsDone: boolean;
    weightKg: number | null;
  };
};

/**
 * The day's summary. "Goals" are every task of the day, every daily habit (or a habit ticked
 * that day: a 3-times-a-week habit is not missed on its day off), and, with nutrition on, the
 * calorie (eaten something and stayed within the goal), water and steps goals.
 */
export function buildDiarySummary(input: DiarySummaryInput) {
  const { modules } = input;
  const tasksOn = modules.has('tasks');
  const habitsOn = modules.has('habits');
  const reviewOn = modules.has('review');
  const nutritionOn = modules.has('nutrition');

  const tasks = tasksOn ? input.tasks : [];
  const minutesDone = tasks.reduce((sum, task) => {
    if (task.completed) return sum + task.minutes;
    const parts = Math.max(1, task.splitCount);
    return sum + Math.round((task.minutes * Math.min(task.splitDone, parts)) / parts);
  }, 0);
  const taskSummary = {
    total: tasks.length,
    done: tasks.filter((task) => task.completed).length,
    important: tasks.filter((task) => task.important).length,
    importantDone: tasks.filter((task) => task.important && task.completed).length,
    minutesPlanned: tasks.reduce((sum, task) => sum + task.minutes, 0),
    minutesDone,
  };

  const habits = habitsOn ? input.habits : [];
  const countedHabits = habits.filter((habit) => habit.done || habit.targetPerWeek >= 7);
  const habitSummary = {
    total: habits.length,
    done: habits.filter((habit) => habit.done).length,
  };

  const n = input.nutrition;
  const caloriesMet = n.meals > 0 && n.calories <= n.calorieGoal;
  const waterMet = n.water >= n.waterGoal;
  const stepsMet = n.stepsDone || n.steps >= n.stepsGoal;

  let goalsTotal = taskSummary.total + countedHabits.length;
  let goalsDone = taskSummary.done + habitSummary.done;
  if (nutritionOn) {
    goalsTotal += 3;
    goalsDone += Number(caloriesMet) + Number(waterMet) + Number(stepsMet);
  }

  return {
    goals: { done: goalsDone, total: goalsTotal },
    tasks: tasksOn ? taskSummary : null,
    habits: habitsOn ? habitSummary : null,
    reviews: reviewOn ? input.reviews : null,
    nutrition: nutritionOn
      ? {
          calories: n.calories,
          calorieGoal: n.calorieGoal,
          caloriesMet,
          water: n.water,
          waterGoal: n.waterGoal,
          waterMet,
          steps: n.steps,
          stepsGoal: n.stepsGoal,
          stepsMet,
          weightKg: n.weightKg,
        }
      : null,
  };
}

async function loadAccount(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true, enabledModules: true },
  });
  if (!user) {
    throw new AppError('Account not found', { statusCode: 404, code: 'USER_NOT_FOUND' });
  }
  return user;
}

async function summaryFor(userId: string, dateKey: string, timezone: string, modules: Set<AppModule>) {
  const day = parseDateOnly(dateKey);
  const next = addUtcDays(day, 1);
  const bounds = getDayBoundsForDateKey(dateKey, timezone);
  const sameDay = { gte: day, lt: next };

  const [tasks, habits, logs, reviewsDone, reviewsDue, settings, meals, water, steps, weight] =
    await Promise.all([
      prisma.dailyTask.findMany({
        where: { userId, date: sameDay },
        select: { completed: true, minutes: true, important: true, splitCount: true, splitDone: true },
      }),
      prisma.habit.findMany({
        where: { userId, isActive: true, createdAt: { lte: bounds.endUtc } },
        select: { id: true, targetPerWeek: true },
      }),
      prisma.habitLog.findMany({
        where: { userId, date: sameDay, completed: true },
        select: { habitId: true },
      }),
      prisma.reviewReminder.count({
        where: { userId, status: 'COMPLETED', completedAt: { gte: bounds.startUtc, lte: bounds.endUtc } },
      }),
      prisma.reviewReminder.count({
        where: { userId, scheduledAt: { gte: bounds.startUtc, lte: bounds.endUtc } },
      }),
      prisma.nutritionSettings.findUnique({
        where: { userId },
        select: { calorieGoal: true, waterGoal: true, stepsGoal: true },
      }),
      prisma.meal.findMany({ where: { userId, date: sameDay }, select: { calories: true } }),
      prisma.waterDay.findFirst({ where: { userId, date: sameDay }, select: { glasses: true } }),
      prisma.stepsDay.findFirst({
        where: { userId, date: sameDay },
        select: { done: true, deviceCount: true, extraSteps: true },
      }),
      prisma.weightDay.findFirst({ where: { userId, date: sameDay }, select: { kg: true } }),
    ]);

  const doneHabits = new Set(logs.map((log) => log.habitId));

  return buildDiarySummary({
    modules,
    tasks,
    habits: habits.map((habit) => ({ targetPerWeek: habit.targetPerWeek, done: doneHabits.has(habit.id) })),
    reviews: { done: reviewsDone, due: reviewsDue },
    nutrition: {
      calories: meals.reduce((sum, meal) => sum + meal.calories, 0),
      meals: meals.length,
      calorieGoal: settings?.calorieGoal ?? 2000,
      water: water?.glasses ?? 0,
      waterGoal: settings?.waterGoal ?? 8,
      steps: (steps?.deviceCount ?? 0) + (steps?.extraSteps ?? 0),
      stepsGoal: settings?.stepsGoal ?? 10000,
      stepsDone: steps?.done ?? false,
      weightKg: weight ? Math.round(weight.kg * 10) / 10 : null,
    },
  });
}

const diarySelect = {
  date: true,
  mood: true,
  energy: true,
  load: true,
  sleepHours: true,
  tags: true,
  text: true,
  wins: true,
  blockers: true,
  tomorrow: true,
  updatedAt: true,
} as const;

export const diaryService = {
  async getDay(userId: string, dateKey: string) {
    const account = await loadAccount(userId);
    const [row, summary] = await Promise.all([
      prisma.diaryDay.findUnique({
        where: { userId_date: { userId, date: parseDateOnly(dateKey) } },
        select: diarySelect,
      }),
      summaryFor(userId, dateKey, account.timezone, enabledModules(account.enabledModules)),
    ]);
    return {
      date: dateKey,
      today: todayKeyInTimeZone(account.timezone),
      day: row ? serializeDiaryDay(row) : null,
      summary,
    };
  },

  async upsertDay(userId: string, dateKey: string, input: UpsertDiaryDayInput) {
    const account = await loadAccount(userId);
    if (dateKey > todayKeyInTimeZone(account.timezone)) {
      throw new AppError('A diary day cannot be filled in ahead', {
        statusCode: 400,
        code: 'DIARY_FUTURE_DAY',
      });
    }
    const date = parseDateOnly(dateKey);
    const row = await prisma.diaryDay.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, ...input },
      update: input,
      select: diarySelect,
    });
    return serializeDiaryDay(row);
  },

  /** Compact days for calendars: only days that have something marked or written. */
  async listRange(userId: string, query: DiaryRangeQuery) {
    const rows = await prisma.diaryDay.findMany({
      where: { userId, date: { gte: parseDateOnly(query.from), lt: addUtcDays(parseDateOnly(query.to), 1) } },
      select: { date: true, mood: true, energy: true, load: true, text: true, wins: true },
      orderBy: { date: 'asc' },
    });
    return rows.map((row) => ({
      date: toDateKey(row.date),
      mood: row.mood,
      energy: row.energy,
      load: row.load,
      hasText: row.text.trim().length > 0 || row.wins.trim().length > 0,
    }));
  },
};
