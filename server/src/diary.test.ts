import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALL_APP_MODULES, type AppModule } from '@/config/appModules.js';
import { buildDiarySummary, type DiarySummaryInput } from '@/services/diary.service.js';
import { getDayBoundsForDateKey } from '@/utils/timezone.js';
import {
  diaryRangeQuerySchema,
  upsertDiaryDaySchema,
} from '@/validations/diary.schemas.js';

function input(overrides: Partial<DiarySummaryInput> = {}): DiarySummaryInput {
  return {
    modules: new Set<AppModule>(ALL_APP_MODULES),
    tasks: [],
    habits: [],
    reviews: { done: 0, due: 0 },
    nutrition: {
      calories: 0,
      meals: 0,
      calorieGoal: 2000,
      water: 0,
      waterGoal: 8,
      steps: 0,
      stepsGoal: 10000,
      stepsDone: false,
      weightKg: null,
    },
    ...overrides,
  };
}

const task = (completed: boolean, minutes = 60, extra: Partial<DiarySummaryInput['tasks'][number]> = {}) => ({
  completed,
  minutes,
  important: false,
  splitCount: 1,
  splitDone: 0,
  ...extra,
});

test('tasks count done, planned and worked minutes (split tasks count their done parts)', () => {
  const summary = buildDiarySummary(
    input({
      tasks: [
        task(true, 90, { important: true }),
        task(false, 120, { splitCount: 4, splitDone: 1 }),
        task(false, 30, { important: true }),
      ],
    }),
  );
  assert.deepEqual(summary.tasks, {
    total: 3,
    done: 1,
    important: 2,
    importantDone: 1,
    minutesPlanned: 240,
    minutesDone: 120,
  });
});

test('goals: tasks, daily habits, ticked habits and three nutrition goals', () => {
  const summary = buildDiarySummary(
    input({
      tasks: [task(true), task(false)],
      habits: [
        { targetPerWeek: 7, done: true },
        { targetPerWeek: 7, done: false },
        { targetPerWeek: 3, done: false },
        { targetPerWeek: 3, done: true },
      ],
      nutrition: {
        calories: 1800,
        meals: 3,
        calorieGoal: 2000,
        water: 8,
        waterGoal: 8,
        steps: 6000,
        stepsGoal: 10000,
        stepsDone: false,
        weightKg: 70.4,
      },
    }),
  );
  // tasks 1/2, habits 2/3 (the untouched 3-a-week habit is not a goal today), nutrition 2/3
  assert.deepEqual(summary.goals, { done: 5, total: 8 });
  assert.equal(summary.nutrition?.caloriesMet, true);
  assert.equal(summary.nutrition?.stepsMet, false);
});

test('no meals means the calorie goal is not met yet', () => {
  const summary = buildDiarySummary(input());
  assert.equal(summary.nutrition?.caloriesMet, false);
  assert.deepEqual(summary.goals, { done: 0, total: 3 });
});

test('switched-off sections are left out of the summary and of the goals', () => {
  const summary = buildDiarySummary(
    input({
      modules: new Set<AppModule>(['tasks', 'notes']),
      tasks: [task(true)],
      habits: [{ targetPerWeek: 7, done: true }],
      reviews: { done: 2, due: 3 },
    }),
  );
  assert.equal(summary.habits, null);
  assert.equal(summary.reviews, null);
  assert.equal(summary.nutrition, null);
  assert.deepEqual(summary.goals, { done: 1, total: 1 });
});

test('day bounds follow the account timezone', () => {
  const helsinki = getDayBoundsForDateKey('2026-12-21', 'Europe/Helsinki');
  assert.equal(helsinki.startUtc.toISOString(), '2026-12-20T22:00:00.000Z');
  assert.equal(helsinki.endUtc.toISOString(), '2026-12-21T21:59:59.999Z');
});

test('diary body: scales are bounded, tags are deduplicated, sleep is rounded to half hours', () => {
  const parsed = upsertDiaryDaySchema.parse({ mood: 4, tags: ['Work', 'work', 'Sport'], sleepHours: 7.3 });
  assert.deepEqual(parsed.tags, ['Work', 'Sport']);
  assert.equal(parsed.sleepHours, 7.5);
  assert.equal(upsertDiaryDaySchema.safeParse({ mood: 6 }).success, false);
  assert.equal(upsertDiaryDaySchema.safeParse({ load: 0 }).success, false);
  assert.equal(upsertDiaryDaySchema.safeParse({}).success, false);
  assert.equal(upsertDiaryDaySchema.safeParse({ userId: 'x' }).success, false);
});

test('range query must be ordered and limited', () => {
  assert.equal(diaryRangeQuerySchema.safeParse({ from: '2026-12-01', to: '2026-12-31' }).success, true);
  assert.equal(diaryRangeQuerySchema.safeParse({ from: '2026-12-31', to: '2026-12-01' }).success, false);
  assert.equal(diaryRangeQuerySchema.safeParse({ from: '2025-01-01', to: '2026-12-31' }).success, false);
  assert.equal(diaryRangeQuerySchema.safeParse({ from: '2026-02-30', to: '2026-03-01' }).success, false);
});
