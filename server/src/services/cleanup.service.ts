import type {
  BudgetOperation,
  DailyTask,
  DiaryDay,
  Meal,
  Prisma,
  WaterDay,
} from '@prisma/client';
import { logger } from '@/config/logger.js';
import { prisma } from '@/config/prisma.js';
import { FREE_LIMITS, shiftDateKey, throwPlanLimit } from '@/config/entitlements.js';
import { assertCreateCount, getEntitlement } from '@/services/entitlements.service.js';
import { AppError } from '@/utils/AppError.js';
import { requireDeleted, requireOwned } from '@/utils/owned.js';
import type { CleanupInput, CleanupPeriod } from '@/validations/cleanup.schemas.js';
import { MAX_HABITS } from '@/validations/rhythm.schemas.js';

/** How long a cleaning can be taken back. */
export const CLEANUP_KEEP_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const PERIOD_DAYS: Record<string, number> = { week: 7, month: 30 };

type SavedMenu = {
  period: string;
  startDate: Date;
  calorieGoal: number;
  wishes: string;
  days: Prisma.JsonValue;
};

/** The removed rows. In the database it is JSON, so its dates come back as ISO strings. */
export type CleanupSnapshot = {
  tasks: DailyTask[];
  meals: Meal[];
  water: WaterDay[];
  finance: BudgetOperation[];
  diary: DiaryDay[];
  habitIds: string[];
  menu: SavedMenu | null;
};

/** Every day of the period; rows of a day are stored at its UTC noon. */
export function cleanupDates({ from, to }: CleanupPeriod): { gte: Date; lt: Date } {
  return {
    gte: new Date(`${from}T00:00:00Z`),
    lt: new Date(`${shiftDateKey(to, 1)}T00:00:00Z`),
  };
}

/** Does the menu cover at least one day of the period? */
export function menuInPeriod(
  menu: { period: string; startDate: Date | null } | null,
  { from, to }: CleanupPeriod,
): boolean {
  if (!menu?.startDate) return false;
  const first = menu.startDate.toISOString().slice(0, 10);
  const last = shiftDateKey(first, (PERIOD_DAYS[menu.period] ?? 7) - 1);
  return first <= to && last >= from;
}

/** A task whose timer is on right now is left alone. */
function taskWhere(
  userId: string,
  period: CleanupPeriod,
  completed: boolean,
): Prisma.DailyTaskWhereInput {
  return { userId, date: cleanupDates(period), completed, focus: { is: null } };
}

/** Removes what was picked and returns the rows. `db` is the transaction. */
export async function takeOut(
  db: Prisma.TransactionClient,
  userId: string,
  input: CleanupInput,
): Promise<CleanupSnapshot> {
  const picked = new Set(input.sections);
  const inPeriod = { userId, date: cleanupDates(input) };
  const snapshot: CleanupSnapshot = {
    tasks: [],
    meals: [],
    water: [],
    finance: [],
    diary: [],
    habitIds: [],
    menu: null,
  };
  // Removed by id: a row added meanwhile is not lost without a copy.
  const ids = (rows: Array<{ id: string }>) => ({
    userId,
    id: { in: rows.map((row) => row.id) },
  });

  for (const completed of [false, true]) {
    if (!picked.has(completed ? 'tasksDone' : 'tasks')) continue;
    snapshot.tasks.push(
      ...(await db.dailyTask.findMany({ where: taskWhere(userId, input, completed) })),
    );
  }
  if (snapshot.tasks.length > 0) await db.dailyTask.deleteMany({ where: ids(snapshot.tasks) });

  if (picked.has('food')) {
    snapshot.meals = await db.meal.findMany({ where: inPeriod });
    snapshot.water = await db.waterDay.findMany({ where: inPeriod });
    await db.meal.deleteMany({ where: ids(snapshot.meals) });
    await db.waterDay.deleteMany({ where: ids(snapshot.water) });
  }
  if (picked.has('finance')) {
    snapshot.finance = await db.budgetOperation.findMany({ where: inPeriod });
    await db.budgetOperation.deleteMany({ where: ids(snapshot.finance) });
  }
  if (picked.has('diary')) {
    snapshot.diary = await db.diaryDay.findMany({ where: inPeriod });
    await db.diaryDay.deleteMany({ where: ids(snapshot.diary) });
  }
  if (picked.has('menu')) {
    const menu = await db.mealPlan.findUnique({ where: { userId } });
    if (menu?.startDate && menuInPeriod(menu, input)) {
      const { period, startDate, calorieGoal, wishes, days } = menu;
      snapshot.menu = { period, startDate, calorieGoal, wishes, days };
      // The row stays: it also counts the menus made this week.
      await db.mealPlan.updateMany({
        where: { userId },
        data: { startDate: null, days: [], wishes: '', calorieGoal: 0 },
      });
    }
  }
  if (input.habitIds.length > 0) {
    const habits = await db.habit.findMany({
      where: { userId, isActive: true, id: { in: input.habitIds } },
      select: { id: true },
    });
    snapshot.habitIds = habits.map((habit) => habit.id);
    // Same as removing a habit by hand: its history stays.
    await db.habit.updateMany({ where: ids(habits), data: { isActive: false } });
  }
  return snapshot;
}

/** Puts the rows back. Whatever was filled in since then wins over the old copy. */
export async function putBack(
  db: Prisma.TransactionClient,
  userId: string,
  saved: CleanupSnapshot,
): Promise<void> {
  await db.dailyTask.createMany({
    data: saved.tasks.map((task) => ({
      ...task,
      userId,
      steps: task.steps as Prisma.InputJsonValue,
    })),
    skipDuplicates: true,
  });
  await db.meal.createMany({
    data: saved.meals.map((meal) => ({ ...meal, userId })),
    skipDuplicates: true,
  });
  await db.waterDay.createMany({
    data: saved.water.map((day) => ({ ...day, userId })),
    skipDuplicates: true,
  });
  await db.diaryDay.createMany({
    data: saved.diary.map((day) => ({ ...day, userId })),
    skipDuplicates: true,
  });
  if (saved.finance.length > 0) {
    // A category may have been deleted since then.
    const categories = await db.budgetCategory.findMany({ where: { userId }, select: { id: true } });
    const known = new Set(categories.map((category) => category.id));
    await db.budgetOperation.createMany({
      data: saved.finance.map((operation) => ({
        ...operation,
        userId,
        categoryId:
          operation.categoryId && known.has(operation.categoryId) ? operation.categoryId : null,
      })),
      skipDuplicates: true,
    });
  }
  if (saved.menu) {
    const { days, ...menu } = saved.menu;
    await db.mealPlan.updateMany({
      where: { userId, startDate: null },
      data: { ...menu, days: days as Prisma.InputJsonValue },
    });
  }
  if (saved.habitIds.length > 0) {
    await db.habit.updateMany({
      where: { userId, id: { in: saved.habitIds } },
      data: { isActive: true },
    });
  }
}

function countByMonth(rows: Array<{ date: Date | string }>): Map<string, number> {
  const months = new Map<string, number>();
  for (const row of rows) {
    const key = new Date(row.date).toISOString().slice(0, 7);
    months.set(key, (months.get(key) ?? 0) + 1);
  }
  return months;
}

/** Clearing, filling again and bringing back must not go around the plan's limits. */
async function assertRoomFor(userId: string, saved: CleanupSnapshot): Promise<void> {
  const { pro } = await getEntitlement(userId);
  if (saved.habitIds.length > 0) {
    const active = await prisma.habit.count({
      where: { userId, isActive: true, id: { notIn: saved.habitIds } },
    });
    if (!pro && active + saved.habitIds.length > FREE_LIMITS.habits) {
      throwPlanLimit('habits', active, FREE_LIMITS.habits);
    }
    if (active + saved.habitIds.length > MAX_HABITS) {
      throw new AppError(`You can track up to ${MAX_HABITS} habits.`, {
        statusCode: 400,
        code: 'HABIT_LIMIT',
      });
    }
  }
  if (pro) return;
  for (const [month, add] of countByMonth(saved.tasks)) {
    await assertCreateCount(userId, 'tasks', add, { dateKey: `${month}-01` });
  }
  for (const [month, add] of countByMonth(saved.finance)) {
    const from = new Date(`${month}-01T00:00:00Z`);
    const to = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1));
    const used = await prisma.budgetOperation.count({
      where: { userId, date: { gte: from, lt: to } },
    });
    if (used + add > FREE_LIMITS.financeOperationsPerMonth) {
      throwPlanLimit('financeOperations', used, FREE_LIMITS.financeOperationsPerMonth);
    }
  }
}

function isEmpty(saved: CleanupSnapshot): boolean {
  return (
    !saved.menu &&
    [saved.tasks, saved.meals, saved.water, saved.finance, saved.diary, saved.habitIds].every(
      (rows) => rows.length === 0,
    )
  );
}

export const cleanupService = {
  /** How much there is to clear in the period. */
  async preview(userId: string, period: CleanupPeriod) {
    const inPeriod = { userId, date: cleanupDates(period) };
    const [tasks, tasksDone, meals, water, finance, diary, menu, habits] = await Promise.all([
      prisma.dailyTask.count({ where: taskWhere(userId, period, false) }),
      prisma.dailyTask.count({ where: taskWhere(userId, period, true) }),
      prisma.meal.count({ where: inPeriod }),
      prisma.waterDay.count({ where: { ...inPeriod, glasses: { gt: 0 } } }),
      prisma.budgetOperation.count({ where: inPeriod }),
      prisma.diaryDay.count({ where: inPeriod }),
      prisma.mealPlan.findUnique({
        where: { userId },
        select: { period: true, startDate: true },
      }),
      prisma.habit.findMany({
        where: { userId, isActive: true },
        select: { id: true, title: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    return {
      ...period,
      tasks,
      tasksDone,
      meals,
      water,
      menu: menuInPeriod(menu, period),
      finance,
      diary,
      habits,
    };
  },

  /** Cleanings that can still be taken back, the latest first. */
  async list(userId: string) {
    const rows = await prisma.cleanup.findMany({
      where: { userId, expiresAt: { gt: new Date() } },
      select: { id: true, fromDate: true, toDate: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });
    return {
      cleanups: rows.map((row) => ({
        id: row.id,
        from: row.fromDate.toISOString().slice(0, 10),
        to: row.toDate.toISOString().slice(0, 10),
        createdAt: row.createdAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
      })),
    };
  },

  async clear(userId: string, input: CleanupInput) {
    return prisma.$transaction(
      async (tx) => {
        const saved = await takeOut(tx, userId, input);
        if (isEmpty(saved)) {
          throw new AppError('There is nothing to clear', {
            statusCode: 404,
            code: 'CLEANUP_EMPTY',
          });
        }
        const cleanup = await tx.cleanup.create({
          data: {
            userId,
            fromDate: new Date(`${input.from}T12:00:00Z`),
            toDate: new Date(`${input.to}T12:00:00Z`),
            data: JSON.parse(JSON.stringify(saved)) as Prisma.InputJsonValue,
            expiresAt: new Date(Date.now() + CLEANUP_KEEP_DAYS * DAY_MS),
          },
          select: { id: true, expiresAt: true },
        });
        return { id: cleanup.id, expiresAt: cleanup.expiresAt.toISOString() };
      },
      { timeout: 20_000 },
    );
  },

  async restore(userId: string, id: string) {
    const cleanup = requireOwned(
      await prisma.cleanup.findFirst({ where: { id, userId, expiresAt: { gt: new Date() } } }),
      'Nothing to bring back',
      'CLEANUP_NOT_FOUND',
    );
    const saved = cleanup.data as unknown as CleanupSnapshot;
    await assertRoomFor(userId, saved);
    await prisma.$transaction(
      async (tx) => {
        // First, so a second tap finds nothing and rows never come back twice.
        const { count } = await tx.cleanup.deleteMany({ where: { id, userId } });
        requireDeleted(count, 'Nothing to bring back', 'CLEANUP_NOT_FOUND');
        await putBack(tx, userId, saved);
      },
      { timeout: 20_000 },
    );
    return { success: true };
  },
};

/** Drops copies that can no longer be brought back. Never throws: it runs with the reminder job. */
export async function pruneCleanups(now: Date = new Date()): Promise<number> {
  try {
    const { count } = await prisma.cleanup.deleteMany({ where: { expiresAt: { lte: now } } });
    return count;
  } catch {
    logger.error('Failed to prune cleanups');
    return 0;
  }
}
