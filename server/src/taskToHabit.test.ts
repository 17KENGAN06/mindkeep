import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import { prisma } from '@/config/prisma.js';
import { dailyTaskService } from '@/services/dailyTask.service.js';
import { taskToHabitSchema } from '@/validations/dailyTask.schemas.js';

/** No database: the few Prisma calls toHabit makes are replaced and recorded. */
type Call = [string, unknown];
let calls: Call[] = [];
let task: Record<string, unknown> | null;
let habit: Record<string, unknown> | null;
let habitCount: number;
let account: Record<string, unknown>;

const client = prisma as unknown as Record<string, unknown>;
const names = ['dailyTask', 'habit', 'user', '$transaction'] as const;
const originals = names.map((name) => client[name]);
const replace = (name: string, value: unknown) =>
  Object.defineProperty(client, name, { value, configurable: true, writable: true });

const record =
  <T>(name: string, result: (args: never) => T) =>
  async (args: never) => {
    calls.push([name, args]);
    return result(args);
  };
const fake = {
  dailyTask: {
    findFirst: record('task.find', () => task),
    deleteMany: record('task.delete', () => ({ count: 3 })),
  },
  habit: {
    findFirst: record('habit.find', () => habit),
    count: record('habit.count', () => habitCount),
    create: record('habit.create', (args: never) => (args as { data: unknown }).data),
  },
  user: {
    findUnique: record('user.find', () => account),
    update: record('user.update', () => ({})),
  },
};
replace('dailyTask', fake.dailyTask);
replace('habit', fake.habit);
replace('user', fake.user);
replace('$transaction', (run: (tx: typeof fake) => unknown) => run(fake));

beforeEach(() => {
  calls = [];
  task = { id: 't1', userId: 'u1', title: 'Read 100%', completed: false };
  habit = null;
  habitCount = 0;
  account = {
    email: 'person@example.test',
    role: 'USER',
    timezone: 'Europe/Helsinki',
    onboardingCompletedAt: new Date(),
    enabledModules: ['tasks'],
    plan: 'FREE',
    createdAt: new Date('2026-01-01'),
  };
});
after(async () => {
  names.forEach((name, index) => replace(name, originals[index]));
  await prisma.$disconnect();
});

const argsOf = (name: string) => calls.filter(([call]) => call === name).map(([, args]) => args);

test('a task becomes a habit and leaves the planner; finished copies are not touched', async () => {
  const result = await dailyTaskService.toHabit('u1', 't1', { timesPerWeek: 3 });
  assert.equal(result.removedTasks, 3);
  assert.deepEqual(argsOf('habit.create'), [
    { data: { userId: 'u1', title: 'Read 100%', targetPerWeek: 3 } },
  ]);
  const [removal] = argsOf('task.delete') as [{ where: Record<string, unknown> }];
  assert.equal(removal.where.userId, 'u1');
  assert.equal(removal.where.completed, false);
  const [byId, copies] = removal.where.OR as [unknown, { title: string; date: { gte: Date } }];
  assert.deepEqual(byId, { id: 't1' });
  // The exact title (not a pattern), and only from today on.
  assert.equal(copies.title, 'Read 100%');
  assert.ok(Date.now() - copies.date.gte.getTime() < 36 * 60 * 60 * 1000);
  // Habits was off: asking for a habit switches it on.
  assert.deepEqual(argsOf('user.update'), [
    { where: { id: 'u1' }, data: { enabledModules: ['tasks', 'habits'] } },
  ]);
});

test('an existing habit is reused, someone else’s task is refused, and the plan limit holds', async () => {
  habit = { id: 'h1', title: 'Read 100%' };
  account.enabledModules = ['tasks', 'habits'];
  const result = await dailyTaskService.toHabit('u1', 't1', { timesPerWeek: 7 });
  assert.equal(result.habit.id, 'h1');
  assert.deepEqual(argsOf('habit.create'), []);
  assert.deepEqual(argsOf('user.update'), []);

  calls = [];
  habit = null;
  habitCount = 7;
  await assert.rejects(dailyTaskService.toHabit('u1', 't1', { timesPerWeek: 7 }), {
    code: 'PLAN_LIMIT',
  });
  assert.deepEqual(argsOf('task.delete'), []);

  task = null;
  await assert.rejects(dailyTaskService.toHabit('u1', 't1', { timesPerWeek: 7 }), {
    code: 'DAILY_TASK_NOT_FOUND',
  });
});

test('how often is 1 to 7 times a week, every day by default', () => {
  assert.equal(taskToHabitSchema.parse({}).timesPerWeek, 7);
  assert.equal(taskToHabitSchema.safeParse({ timesPerWeek: 8 }).success, false);
});
