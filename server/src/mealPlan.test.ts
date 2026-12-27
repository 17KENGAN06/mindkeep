import assert from 'node:assert/strict';
import { test } from 'node:test';
import { menusThisWeek, missingForMenu } from '@/services/mealPlan.service.js';
import {
  dayKinds,
  menuPrompt,
  parseMenu,
  storedMenu,
  swapPrompt,
  weightDirection,
} from '@/services/mealPlanAi.js';
import { buildMealPlanSchema, swapDishSchema } from '@/validations/nutrition.schemas.js';

const dish = (kind: string, extra: Record<string, unknown> = {}) => ({
  kind,
  title: `Dish ${kind}`,
  portion: 'oats 60 g',
  calories: 500,
  protein: 20,
  fat: 10.04,
  carbs: '55',
  ...extra,
});
const day = (count: number) => ({ meals: dayKinds(count).map((kind) => dish(kind)) });
const week = (count: number) => ({ days: Array.from({ length: 7 }, () => day(count)) });

test('a full menu is read in the order of the meals', () => {
  for (const count of [3, 4, 5]) {
    const menu = parseMenu(week(count), count);
    assert.equal(menu?.length, 7);
    assert.deepEqual(menu![0]!.map((item) => item.kind), dayKinds(count));
    assert.equal(menu![0]![0]!.fat, 10);
    assert.equal(menu![0]![0]!.carbs, 55);
    assert.deepEqual(storedMenu(JSON.parse(JSON.stringify(menu))), menu);
  }
});

test('a menu with holes or nonsense is refused, not shown', () => {
  for (const raw of [null, 'x', {}, { days: [] }, { days: week(4).days.slice(0, 6) }]) {
    assert.equal(parseMenu(raw, 4), null);
  }
  assert.equal(parseMenu(week(3), 4), null);
  const broken = week(3);
  broken.days[4]!.meals[1] = dish('lunch', { calories: 'many' });
  assert.equal(parseMenu(broken, 3), null);
  assert.deepEqual(storedMenu([]), []);
  assert.deepEqual(storedMenu([[{ title: 1 }]]), []);
});

test('macros may be missing, extra meals are dropped', () => {
  const raw = week(3);
  raw.days[0]!.meals[0] = dish('breakfast', { protein: null });
  raw.days[0]!.meals.push(dish('snack'));
  const menu = parseMenu(raw, 3)!;
  assert.equal(menu[0]![0]!.protein, null);
  assert.equal(menu[0]!.length, 3);
});

test('only the direction of the weight goes to the AI', () => {
  assert.equal(weightDirection(82.3, 75), 'lose');
  assert.equal(weightDirection(60, 65), 'gain');
  assert.equal(weightDirection(70, 70.2), 'keep');
  assert.equal(weightDirection(null, 70), null);
  const basis = { calorieGoal: 1900, direction: 'lose' as const, wishes: 'no nuts' };
  const prompt = menuPrompt(basis, 4, 'ru');
  assert.match(prompt, /1900/);
  assert.match(prompt, /"no nuts"/);
  assert.match(prompt, /must not appear/);
  assert.match(prompt, /Russian/);
  const menu = parseMenu(week(3), 3)!;
  assert.match(swapPrompt(basis, menu[0]![1]!, ['Soup'], 'en'), /"no nuts"[\s\S]*"Soup"/);
});

test('menus are counted in a week that starts with the first one', () => {
  const now = Date.parse('2026-12-27T12:00:00Z');
  const row = (daysAgo: number, buildCount: number) => ({
    buildCount,
    buildWeekStart: new Date(now - daysAgo * 86_400_000),
  });
  assert.equal(menusThisWeek(null, now).used, 0);
  assert.equal(menusThisWeek(row(3, 2), now).used, 2);
  assert.equal(menusThisWeek(row(3, 2), now).resetsAt?.toISOString(), '2026-12-31T12:00:00.000Z');
  assert.equal(menusThisWeek(row(7, 2), now).used, 0);
});

test('input limits', () => {
  assert.equal(buildMealPlanSchema.parse({ period: 'month' }).mealsPerDay, 4);
  assert.equal(buildMealPlanSchema.safeParse({ period: 'year' }).success, false);
  assert.equal(buildMealPlanSchema.safeParse({ period: 'week', mealsPerDay: 9 }).success, false);
  assert.equal(swapDishSchema.safeParse({ day: 7, dish: 0, title: 'x' }).success, false);
});

test('a menu needs the own calorie goal and both weights', () => {
  const full = { calorieGoalDefault: false, currentWeightKg: 82, weightGoalKg: 75 };
  assert.deepEqual(missingForMenu(full), []);
  assert.deepEqual(missingForMenu({ ...full, calorieGoalDefault: true }), ['calories']);
  assert.deepEqual(missingForMenu({ ...full, currentWeightKg: null }), ['weight']);
  assert.deepEqual(missingForMenu({ ...full, weightGoalKg: null }), ['goal']);
  assert.deepEqual(
    missingForMenu({ calorieGoalDefault: true, currentWeightKg: null, weightGoalKg: null }),
    ['calories', 'weight', 'goal'],
  );
});
