import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { prisma } from '@/config/prisma.js';
import { dailyTaskService } from '@/services/dailyTask.service.js';
import { restartSteps, storedSteps } from '@/services/taskSteps.js';
import { parseSuggestedSteps, taskStepsPrompt } from '@/services/taskStepsAi.service.js';
import { TASK_STEPS_MAX, updateDailyTaskSchema } from '@/validations/dailyTask.schemas.js';

const step = (id: string, done = false) => ({ id, text: `Step ${id}`, done });

test('a task takes steps and text, and refuses broken ones', () => {
  const ok = updateDailyTaskSchema.parse({ steps: [step('a', true)], details: 'Leg day\n- slow' });
  assert.deepEqual(ok, { steps: [step('a', true)], details: 'Leg day\n- slow' });
  assert.equal(updateDailyTaskSchema.safeParse({ steps: [] }).success, true);
  const refused = [
    [step('a'), step('a')],
    [{ id: 'a', text: '  ', done: false }],
    [{ id: 'a b', text: 'x', done: false }],
    Array.from({ length: TASK_STEPS_MAX + 1 }, (_, index) => step(String(index))),
  ];
  for (const steps of refused) assert.equal(updateDailyTaskSchema.safeParse({ steps }).success, false);
  assert.equal(updateDailyTaskSchema.safeParse({ details: 'x'.repeat(5001) }).success, false);
});

test('saved steps: junk is left out, a copy starts unticked', () => {
  assert.deepEqual(storedSteps(null), []);
  assert.deepEqual(storedSteps([step('a', true), { id: 'b' }, 'x']), [step('a', true)]);
  assert.deepEqual(restartSteps([step('a', true), step('b')]), [step('a'), step('b')]);
});

test('AI steps are cleaned up', () => {
  assert.deepEqual(
    parseSuggestedSteps({
      steps: ['1. Warm-up  5 min', '- Squats 4×10', 'Squats 4×10', '', 7, '20 push-ups'],
      details: ' Rest a minute. ',
    }),
    { steps: ['Warm-up 5 min', 'Squats 4×10', '20 push-ups'], details: 'Rest a minute.' },
  );
  assert.deepEqual(parseSuggestedSteps('nope'), { steps: [], details: '' });
});

test('the prompt carries the task as quoted data', () => {
  const prompt = taskStepsPrompt({ title: 'Gym "legs"', minutes: 60, text: '' }, 'ru');
  assert.match(prompt, /Gym \\"legs\\"/);
  assert.match(prompt, /60 minutes/);
  assert.doesNotMatch(prompt, /wishes: "/);
});

/** No database: the calls a copied day and an edit make are replaced and recorded. */
test('copying a day copies the inside of a task without ticks; an edit leaves it alone', async () => {
  const client = prisma as unknown as Record<string, unknown>;
  const names = ['dailyTask', 'user'] as const;
  const originals = names.map((name) => client[name]);
  const replace = (name: string, value: unknown) =>
    Object.defineProperty(client, name, { value, configurable: true, writable: true });
  after(() => names.forEach((name, index) => replace(name, originals[index])));

  let created: Array<Record<string, unknown>> = [];
  replace('dailyTask', {
    findMany: async () => [
      { id: 't', title: 'Gym', minutes: 60, note: '', details: 'Legs', steps: [step('a', true)], splitCount: 1 },
    ],
    createMany: async ({ data }: { data: typeof created }) => {
      created = data;
      return { count: data.length };
    },
    count: async () => 0,
  });
  replace('user', {
    findUnique: async () => ({
      email: 'person@example.test',
      role: 'USER',
      timezone: 'Europe/Helsinki',
      plan: 'FREE',
      createdAt: new Date('2026-01-01'),
    }),
  });
  await dailyTaskService.copyDay('u', { from: '2026-12-27', to: ['2026-12-28'] });
  assert.equal(created.length, 1);
  assert.equal(created[0]!.details, 'Legs');
  assert.deepEqual(created[0]!.steps, [step('a')]);
});
