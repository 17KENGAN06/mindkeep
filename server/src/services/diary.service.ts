import { prisma } from '@/config/prisma.js';
import { ALL_APP_MODULES, normalizeAppModules, type AppModule } from '@/config/appModules.js';
import { AppError } from '@/utils/AppError.js';
import { getDayBoundsForDateKey, todayKeyInTimeZone } from '@/utils/timezone.js';
import type { DiaryInsightsQuery, DiaryRangeQuery, UpsertDiaryDayInput } from '@/validations/diary.schemas.js';
import { buildInsights, insightsFrom, patternsFrom, type DayFact } from '@/services/diaryInsights.js';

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
    spentSeconds?: number;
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
    /** Real time from the task timer. */
    minutesTracked: Math.round(
      tasks.reduce((sum, task) => sum + (task.spentSeconds ?? 0), 0) / 60,
    ),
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

/** Every day key from `from` to `to` (inclusive). */
function dayKeys(from: string, to: string): string[] {
  const keys: string[] = [];
  for (let day = parseDateOnly(from); toDateKey(day) <= to; day = addUtcDays(day, 1)) keys.push(toDateKey(day));
  return keys;
}

/**
 * Summary inputs for each day of a range, with one query per table. The day page (one day) and
 * the insights (six weeks) both read through here, so they count the same way.
 */
async function loadSummaryInputs(
  userId: string,
  from: string,
  to: string,
  timezone: string,
  modules: Set<AppModule>,
): Promise<Map<string, DiarySummaryInput>> {
  const range = { gte: parseDateOnly(from), lt: addUtcDays(parseDateOnly(to), 1) };
  const startUtc = getDayBoundsForDateKey(from, timezone).startUtc;
  const endUtc = getDayBoundsForDateKey(to, timezone).endUtc;
  const localKey = (at: Date) => todayKeyInTimeZone(timezone, at);

  const [tasks, habits, logs, reviewsDone, reviewsDue, settings, meals, water, steps, weight] =
    await Promise.all([
      prisma.dailyTask.findMany({
        where: { userId, date: range },
        select: { date: true, completed: true, minutes: true, important: true, splitCount: true, splitDone: true, spentSeconds: true },
      }),
      prisma.habit.findMany({
        where: { userId, isActive: true, createdAt: { lte: endUtc } },
        select: { id: true, targetPerWeek: true, createdAt: true },
      }),
      prisma.habitLog.findMany({
        where: { userId, date: range, completed: true },
        select: { habitId: true, date: true },
      }),
      prisma.reviewReminder.findMany({
        where: { userId, status: 'COMPLETED', completedAt: { gte: startUtc, lte: endUtc } },
        select: { completedAt: true },
      }),
      prisma.reviewReminder.findMany({
        where: { userId, scheduledAt: { gte: startUtc, lte: endUtc } },
        select: { scheduledAt: true },
      }),
      prisma.nutritionSettings.findUnique({
        where: { userId },
        select: { calorieGoal: true, waterGoal: true, stepsGoal: true },
      }),
      prisma.meal.findMany({ where: { userId, date: range }, select: { date: true, calories: true } }),
      prisma.waterDay.findMany({ where: { userId, date: range }, select: { date: true, glasses: true } }),
      prisma.stepsDay.findMany({
        where: { userId, date: range },
        select: { date: true, done: true, deviceCount: true, extraSteps: true },
      }),
      prisma.weightDay.findMany({ where: { userId, date: range }, select: { date: true, kg: true } }),
    ]);

  const count = (keys: string[]) => {
    const map = new Map<string, number>();
    keys.forEach((key) => map.set(key, (map.get(key) ?? 0) + 1));
    return map;
  };
  const reviewsDoneBy = count(reviewsDone.map((row) => localKey(row.completedAt!)));
  const reviewsDueBy = count(reviewsDue.map((row) => localKey(row.scheduledAt)));
  const logsBy = new Map<string, Set<string>>();
  logs.forEach((log) => {
    const key = toDateKey(log.date);
    if (!logsBy.has(key)) logsBy.set(key, new Set());
    logsBy.get(key)!.add(log.habitId);
  });
  const waterBy = new Map(water.map((row) => [toDateKey(row.date), row.glasses]));
  const stepsBy = new Map(steps.map((row) => [toDateKey(row.date), row]));
  const weightBy = new Map(weight.map((row) => [toDateKey(row.date), row.kg]));
  const habitStart = habits.map((habit) => ({ ...habit, since: localKey(habit.createdAt) }));

  const result = new Map<string, DiarySummaryInput>();
  for (const key of dayKeys(from, to)) {
    const dayMeals = meals.filter((meal) => toDateKey(meal.date) === key);
    const done = logsBy.get(key) ?? new Set<string>();
    const stepsRow = stepsBy.get(key);
    const kg = weightBy.get(key);
    result.set(key, {
      modules,
      tasks: tasks.filter((task) => toDateKey(task.date) === key),
      habits: habitStart
        .filter((habit) => habit.since <= key)
        .map((habit) => ({ targetPerWeek: habit.targetPerWeek, done: done.has(habit.id) })),
      reviews: { done: reviewsDoneBy.get(key) ?? 0, due: reviewsDueBy.get(key) ?? 0 },
      nutrition: {
        calories: dayMeals.reduce((sum, meal) => sum + meal.calories, 0),
        meals: dayMeals.length,
        calorieGoal: settings?.calorieGoal ?? 2000,
        water: waterBy.get(key) ?? 0,
        waterGoal: settings?.waterGoal ?? 8,
        steps: (stepsRow?.deviceCount ?? 0) + (stepsRow?.extraSteps ?? 0),
        stepsGoal: settings?.stepsGoal ?? 10000,
        stepsDone: stepsRow?.done ?? false,
        weightKg: kg !== undefined ? Math.round(kg * 10) / 10 : null,
      },
    });
  }
  return result;
}

async function summaryFor(userId: string, dateKey: string, timezone: string, modules: Set<AppModule>) {
  const inputs = await loadSummaryInputs(userId, dateKey, dateKey, timezone, modules);
  return buildDiarySummary(inputs.get(dateKey)!);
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
  /** Evening reminder time ("HH:MM", account zone); null = off. The apps show the reminder. */
  async getReminder(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { diaryReminderTime: true },
    });
    return { time: user?.diaryReminderTime ?? null };
  },

  async setReminder(userId: string, time: string | null) {
    const user = await prisma.user.update({
      where: { id: userId },
      data: { diaryReminderTime: time },
      select: { diaryReminderTime: true },
    });
    // Apps up to 1.2.x change the time here; browsers read it from the shared schedule.
    if (time) {
      await prisma.reminderSchedule.updateMany({ where: { userId }, data: { diaryAt: time } });
    }
    return { time: user.diaryReminderTime };
  },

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

  /**
   * Load norm, overload signal, last two weeks and the four-week chart. Days after today are
   * never read: a date ahead is answered as today.
   */
  async getInsights(userId: string, query: DiaryInsightsQuery) {
    const account = await loadAccount(userId);
    const today = todayKeyInTimeZone(account.timezone);
    const date = query.date && query.date < today ? query.date : today;
    const from = insightsFrom(date);
    const [inputs, rows, history] = await Promise.all([
      loadSummaryInputs(userId, from, date, account.timezone, enabledModules(account.enabledModules)),
      prisma.diaryDay.findMany({
        where: { userId, date: { gte: parseDateOnly(from), lt: addUtcDays(parseDateOnly(date), 1) } },
        select: { date: true, mood: true, energy: true, load: true },
      }),
      prisma.diaryDay.findMany({
        where: {
          userId,
          date: { gte: parseDateOnly(patternsFrom(date)), lt: addUtcDays(parseDateOnly(date), 1) },
        },
        select: { date: true, mood: true, energy: true },
      }),
    ]);
    const marks = new Map(rows.map((row) => [toDateKey(row.date), row]));
    const facts = new Map<string, DayFact>();
    for (const [key, input] of inputs) {
      const summary = buildDiarySummary(input);
      const mark = marks.get(key);
      facts.set(key, {
        date: key,
        minutes: summary.tasks?.minutesDone ?? 0,
        minutesPlanned: summary.tasks?.minutesPlanned ?? 0,
        tasksDone: summary.tasks?.done ?? 0,
        goalsDone: summary.goals.done,
        goalsTotal: summary.goals.total,
        mood: mark?.mood ?? null,
        energy: mark?.energy ?? null,
        load: mark?.load ?? null,
      });
    }
    return {
      today,
      ...buildInsights(
        facts,
        date,
        history.map((mark) => ({ date: toDateKey(mark.date), mood: mark.mood, energy: mark.energy })),
      ),
    };
  },
};
