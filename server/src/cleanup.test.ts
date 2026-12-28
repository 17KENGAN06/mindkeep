import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Prisma } from '@prisma/client';
import {
  cleanupDates,
  menuInPeriod,
  putBack,
  takeOut,
  type CleanupSnapshot,
} from '@/services/cleanup.service.js';
import { cleanupPeriodSchema, cleanupSchema } from '@/validations/cleanup.schemas.js';

type Row = Record<string, unknown> & { id: string };
const noon = (key: string) => new Date(`${key}T12:00:00Z`);

/** Just enough of Prisma to run the real queries of the service against arrays. */
function fakeDb(tables: Record<string, Row[]>) {
  const matches = (row: Row, where: Record<string, unknown> = {}): boolean =>
    Object.entries(where).every(([key, want]) => {
      const value = row[key];
      if (want === null || typeof want !== 'object') return (value ?? null) === want;
      const rule = want as { gte?: Date; lt?: Date; in?: string[]; is?: null };
      if ('is' in rule) return (value ?? null) === rule.is;
      if (rule.in) return rule.in.includes(value as string);
      return (value as Date) >= rule.gte! && (value as Date) < rule.lt!;
    });
  const table = (name: string) => {
    const rows = () => (tables[name] ??= []);
    return {
      findMany: async ({ where }: { where: Record<string, unknown> }) =>
        rows().filter((row) => matches(row, where)),
      findUnique: async ({ where }: { where: Record<string, unknown> }) =>
        rows().find((row) => matches(row, where)) ?? null,
      deleteMany: async ({ where }: { where: Record<string, unknown> }) => {
        const before = rows().length;
        tables[name] = rows().filter((row) => !matches(row, where));
        return { count: before - tables[name].length };
      },
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: object }) => {
        rows()
          .filter((row) => matches(row, where))
          .forEach((row) => Object.assign(row, data));
      },
      createMany: async ({ data }: { data: Row[] }) => {
        for (const row of data) {
          if (!rows().some((other) => other.id === row.id)) rows().push(row);
        }
      },
    };
  };
  return new Proxy({}, { get: (_, name: string) => table(name) }) as Prisma.TransactionClient;
}

const january = { from: '2027-01-01', to: '2027-01-31' };
const all = cleanupSchema.parse({
  ...january,
  sections: ['tasks', 'tasksDone', 'food', 'menu', 'finance', 'diary'],
  habitIds: ['h1', 'other'],
});

function account(): Record<string, Row[]> {
  const dated = (id: string, key: string, more: object = {}): Row => ({
    id,
    userId: 'me',
    date: noon(key),
    ...more,
  });
  return {
    dailyTask: [
      dated('first', '2027-01-01', { completed: false }),
      dated('last', '2027-01-31', { completed: false }),
      dated('done', '2027-01-10', { completed: true }),
      dated('timed', '2027-01-11', { completed: false, focus: { taskId: 'timed' } }),
      dated('december', '2026-12-31', { completed: false }),
      dated('february', '2027-02-01', { completed: false }),
      { ...dated('foreign', '2027-01-05', { completed: false }), userId: 'someone' },
    ],
    meal: [dated('meal', '2027-01-02'), dated('old-meal', '2026-12-28')],
    waterDay: [dated('water', '2027-01-02', { glasses: 3 })],
    budgetOperation: [dated('money', '2027-01-03', { categoryId: 'gone' })],
    diaryDay: [dated('diary', '2027-01-03')],
    budgetCategory: [],
    habit: [
      { id: 'h1', userId: 'me', isActive: true },
      { id: 'h2', userId: 'me', isActive: true },
      { id: 'other', userId: 'someone', isActive: true },
    ],
    mealPlan: [
      {
        id: 'plan',
        userId: 'me',
        period: 'week',
        startDate: noon('2026-12-28'),
        calorieGoal: 2000,
        wishes: 'cheap',
        days: [[1]],
        buildCount: 1,
      },
    ],
  };
}
const idsOf = (rows: Row[] | undefined) => (rows ?? []).map((row) => row.id).sort();

test('the period includes its first and last day', () => {
  const { gte, lt } = cleanupDates(january);
  assert.ok(noon('2027-01-01') >= gte && noon('2027-01-31') < lt);
  assert.ok(noon('2026-12-31') < gte && noon('2027-02-01') >= lt);
});

test('any period of up to a year can be picked, never a reversed or unreal one', () => {
  const ok = (from: string, to: string) => cleanupPeriodSchema.safeParse({ from, to }).success;
  assert.equal(ok('2027-01-05', '2027-01-05'), true);
  assert.equal(ok('2026-11-10', '2027-01-20'), true);
  assert.equal(ok('2027-01-20', '2027-01-10'), false);
  assert.equal(ok('2027-01-01', '2028-02-01'), false);
  assert.equal(ok('2027-02-01', '2027-02-30'), false);
  assert.equal(cleanupSchema.safeParse(january).success, false);
  assert.equal(cleanupSchema.safeParse({ ...january, sections: ['weight'] }).success, false);
});

test('only what was picked goes, only in the period, only the own rows', async () => {
  const tables = account();
  const saved = await takeOut(
    fakeDb(tables),
    'me',
    cleanupSchema.parse({ ...january, sections: ['tasks'] }),
  );
  assert.deepEqual(idsOf(saved.tasks as unknown as Row[]), ['first', 'last']);
  assert.deepEqual(idsOf(tables.dailyTask), ['december', 'done', 'february', 'foreign', 'timed']);
  assert.equal(tables.meal!.length, 2);
  assert.equal(tables.habit!.every((habit) => habit.isActive), true);
  assert.ok(tables.mealPlan![0]!.startDate);
});

test('everything cleared comes back as it was', async () => {
  const tables = account();
  const before = account();
  const db = fakeDb(tables);
  const saved = await takeOut(db, 'me', all);
  assert.deepEqual(idsOf(tables.dailyTask), ['december', 'february', 'foreign', 'timed']);
  assert.deepEqual(idsOf(tables.meal), ['old-meal']);
  assert.deepEqual(saved.habitIds, ['h1']);
  assert.equal(tables.habit!.find((habit) => habit.id === 'other')!.isActive, true);
  assert.equal(tables.mealPlan![0]!.startDate, null);
  assert.equal(tables.mealPlan![0]!.buildCount, 1);

  await putBack(db, 'me', JSON.parse(JSON.stringify(saved)) as CleanupSnapshot);
  for (const name of ['dailyTask', 'meal', 'waterDay', 'budgetOperation', 'diaryDay']) {
    assert.deepEqual(idsOf(tables[name]), idsOf(before[name]), name);
  }
  // Its category no longer exists.
  assert.equal(tables.budgetOperation![0]!.categoryId, null);
  assert.equal(tables.habit!.every((habit) => habit.isActive), true);
  assert.equal(tables.mealPlan![0]!.wishes, 'cheap');
});

test('a menu made after the cleaning is not replaced by the old one', async () => {
  const tables = account();
  const db = fakeDb(tables);
  const saved = await takeOut(db, 'me', all);
  Object.assign(tables.mealPlan![0]!, { startDate: noon('2027-01-04'), wishes: 'new' });
  await putBack(db, 'me', saved);
  assert.equal(tables.mealPlan![0]!.wishes, 'new');
});

test('the menu belongs to a period when one of its days does', () => {
  const week = { period: 'week', startDate: noon('2026-12-28') };
  assert.equal(menuInPeriod(week, january), true);
  assert.equal(menuInPeriod(week, { from: '2027-01-04', to: '2027-01-10' }), false);
  assert.equal(menuInPeriod({ ...week, period: 'month' }, { from: '2027-01-26', to: '2027-01-30' }), true);
  assert.equal(menuInPeriod({ ...week, startDate: null }, january), false);
  assert.equal(menuInPeriod(null, january), false);
});
