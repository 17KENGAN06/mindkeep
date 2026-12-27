import type { MealPlan, Prisma } from '@prisma/client';
import { parseDateKeyUtc, shiftDateKey } from '@/config/entitlements.js';
import { prisma } from '@/config/prisma.js';
import { resolveAppLocale } from '@/services/emailCopy.js';
import { getEntitlement } from '@/services/entitlements.service.js';
import { requestGeminiJson, type GeminiJsonErrors } from '@/services/geminiJson.service.js';
import {
  menuPrompt,
  parseDish,
  parseMenu,
  storedMenu,
  swapPrompt,
  weightDirection,
} from '@/services/mealPlanAi.js';
import { AppError } from '@/utils/AppError.js';
import { todayKeyInTimeZone } from '@/utils/timezone.js';
import type { BuildMealPlanInput, SwapDishInput } from '@/validations/nutrition.schemas.js';

/** Menus a week. Counted in the database, so a restart or a deleted menu does not reset it. */
export const MEAL_PLANS_WEEKLY_FREE = 1;
export const MEAL_PLANS_WEEKLY_PAID = 10;
/** No menu is written for less: eating that little needs a doctor, not an app. */
export const MEAL_PLAN_MIN_CALORIES = 1200;

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const PERIOD_DAYS = { week: 7, month: 30 } as const;

const MEAL_PLAN_ERRORS: GeminiJsonErrors = {
  failedCode: 'MEAL_PLAN_FAILED',
  failedMessage: 'Could not make the menu',
  unavailableCode: 'MEAL_PLAN_UNAVAILABLE',
  unavailableMessage: 'The AI menu is not connected yet',
  logLabel: 'Meal plan',
};

type Counted = Pick<MealPlan, 'buildCount' | 'buildWeekStart'>;

/** Menus made in the running week; the week starts with its first menu. */
export function menusThisWeek(row: Counted | null, now: number) {
  const start = row?.buildWeekStart?.getTime();
  if (!row || start === undefined || now - start >= WEEK_MS) return { used: 0, resetsAt: null };
  return { used: row.buildCount, resetsAt: new Date(start + WEEK_MS) };
}

function serializePlan(row: MealPlan | null) {
  const days = storedMenu(row?.days);
  if (!row?.startDate || days.length === 0) return null;
  const period = row.period === 'month' ? 'month' : 'week';
  const from = row.startDate.toISOString().slice(0, 10);
  return {
    period,
    from,
    to: shiftDateKey(from, PERIOD_DAYS[period] - 1),
    calorieGoal: row.calorieGoal,
    wishes: row.wishes,
    days,
  };
}

type Basis = {
  calorieGoalDefault: boolean;
  currentWeightKg: number | null;
  weightGoalKg: number | null;
};

/** A menu is made only when everything it is based on is this person's own. */
export function missingForMenu(basis: Basis): Array<'calories' | 'weight' | 'goal'> {
  return [
    ...(basis.calorieGoalDefault ? (['calories'] as const) : []),
    ...(basis.currentWeightKg === null ? (['weight'] as const) : []),
    ...(basis.weightGoalKg === null ? (['goal'] as const) : []),
  ];
}

async function basisFor(userId: string) {
  const [settings, weight] = await Promise.all([
    prisma.nutritionSettings.upsert({ where: { userId }, create: { userId }, update: {} }),
    prisma.weightDay.findFirst({ where: { userId }, orderBy: { date: 'desc' }, select: { kg: true } }),
  ]);
  return {
    calorieGoal: settings.calorieGoal,
    /** Every account starts with 2000; it is their own only after the calculator (it stores the body data). */
    calorieGoalDefault: settings.calorieGoal === 2000 && settings.bodySex === null,
    currentWeightKg: weight ? Math.round(weight.kg * 10) / 10 : null,
    weightGoalKg: settings.weightGoal === null ? null : Math.round(settings.weightGoal * 10) / 10,
    minCalories: MEAL_PLAN_MIN_CALORIES,
  };
}

async function view(userId: string, row: MealPlan | null) {
  const [basis, entitlement] = await Promise.all([basisFor(userId), getEntitlement(userId)]);
  const { used, resetsAt } = menusThisWeek(row, Date.now());
  return {
    plan: serializePlan(row),
    basis,
    quota: {
      used,
      limit: entitlement.pro ? MEAL_PLANS_WEEKLY_PAID : MEAL_PLANS_WEEKLY_FREE,
      resetsAt: resetsAt?.toISOString() ?? null,
    },
  };
}

export const mealPlanService = {
  async read(userId: string) {
    return view(userId, await prisma.mealPlan.findUnique({ where: { userId } }));
  },

  /** Makes a new menu and puts it in place of the old one; a failed try changes nothing. */
  async build(userId: string, input: BuildMealPlanInput, localeHeader?: string | null) {
    const [row, basis, entitlement] = await Promise.all([
      prisma.mealPlan.findUnique({ where: { userId } }),
      basisFor(userId),
      getEntitlement(userId),
    ]);
    const missing = missingForMenu(basis);
    if (missing.length > 0) {
      throw new AppError('Fill in the calorie goal and both weights first', {
        statusCode: 422,
        code: 'MEAL_PLAN_DATA_MISSING',
        details: { missing },
      });
    }
    if (basis.calorieGoal < MEAL_PLAN_MIN_CALORIES) {
      throw new AppError('The calorie goal is too low for a menu', {
        statusCode: 422,
        code: 'MEAL_PLAN_LOW_CALORIES',
      });
    }
    const limit = entitlement.pro ? MEAL_PLANS_WEEKLY_PAID : MEAL_PLANS_WEEKLY_FREE;
    const week = menusThisWeek(row, Date.now());
    if (week.used >= limit) {
      throw new AppError('You have used this week’s menus', {
        statusCode: 429,
        code: 'MEAL_PLAN_WEEKLY_LIMIT',
      });
    }

    const prompt = menuPrompt(
      {
        calorieGoal: basis.calorieGoal,
        direction: weightDirection(basis.currentWeightKg, basis.weightGoalKg),
        wishes: input.wishes,
      },
      input.mealsPerDay,
      resolveAppLocale(localeHeader),
    );
    const menu = parseMenu(await requestGeminiJson(prompt, MEAL_PLAN_ERRORS), input.mealsPerDay);
    if (!menu) {
      throw new AppError(MEAL_PLAN_ERRORS.failedMessage, {
        statusCode: 502,
        code: MEAL_PLAN_ERRORS.failedCode,
      });
    }

    const today = todayKeyInTimeZone(entitlement.timezone || 'Europe/Helsinki');
    const data = {
      period: input.period,
      startDate: parseDateKeyUtc(today),
      calorieGoal: basis.calorieGoal,
      wishes: input.wishes,
      days: menu as Prisma.InputJsonValue,
      ...(week.used > 0
        ? { buildCount: week.used + 1 }
        : { buildCount: 1, buildWeekStart: new Date() }),
    };
    const saved = await prisma.mealPlan.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    return view(userId, saved);
  },

  async swap(userId: string, input: SwapDishInput, localeHeader?: string | null) {
    const changed = () =>
      new AppError('The menu has changed', { statusCode: 409, code: 'MEAL_PLAN_CHANGED' });
    const row = await prisma.mealPlan.findUnique({ where: { userId } });
    const plan = serializePlan(row);
    const dish = plan?.days[input.day]?.[input.dish];
    if (!row || !plan || !dish || dish.title !== input.title) throw changed();

    const basis = await basisFor(userId);
    const others = plan.days
      .flat()
      .filter((item) => item.kind === dish.kind && item !== dish)
      .map((item) => item.title);
    const prompt = swapPrompt(
      {
        calorieGoal: plan.calorieGoal,
        direction: weightDirection(basis.currentWeightKg, basis.weightGoalKg),
        wishes: plan.wishes,
      },
      dish,
      others,
      resolveAppLocale(localeHeader),
    );
    const next = parseDish(await requestGeminiJson(prompt, MEAL_PLAN_ERRORS), dish.kind);
    if (!next) {
      throw new AppError(MEAL_PLAN_ERRORS.failedMessage, {
        statusCode: 502,
        code: MEAL_PLAN_ERRORS.failedCode,
      });
    }
    const days = plan.days.map((day, dayAt) =>
      dayAt === input.day ? day.map((item, at) => (at === input.dish ? next : item)) : day,
    );
    // The answer took a while: write only over the menu it was made for.
    const { count } = await prisma.mealPlan.updateMany({
      where: { userId, updatedAt: row.updatedAt },
      data: { days: days as Prisma.InputJsonValue },
    });
    if (count === 0) throw changed();
    return this.read(userId);
  },

  /** Clears the menu and the wishes; the count of the week stays. */
  async remove(userId: string) {
    await prisma.mealPlan.updateMany({
      where: { userId },
      data: { startDate: null, days: [], wishes: '', calorieGoal: 0 },
    });
    return this.read(userId);
  },
};
