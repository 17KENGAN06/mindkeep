import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  expandPlannerRules,
  isoWeekday,
  parsePlannerPayload,
  taskPlannerPrompt,
} from '@/services/taskPlanner.service.js';
import { batchCreateDailyTasksSchema, taskPlannerSchema } from '@/validations/dailyTask.schemas.js';

// December 2026: the 1st is a Tuesday.
const month = { from: '2026-12-01', to: '2026-12-31', today: '2026-12-01' };

test('isoWeekday counts Monday as 1 and Sunday as 7', () => {
  assert.equal(isoWeekday('2026-12-01'), 2);
  assert.equal(isoWeekday('2026-12-06'), 7);
  assert.equal(isoWeekday('2026-12-07'), 1);
});

test('gym on Tuesday and Thursday for 90 minutes fills every such day of the month', () => {
  const rules = parsePlannerPayload({ items: [{ title: 'Gym', minutes: 90, weekdays: [2, 4] }] });
  const tasks = expandPlannerRules(rules, month);
  assert.deepEqual(
    tasks.map((task) => task.date),
    ['2026-12-01', '2026-12-03', '2026-12-08', '2026-12-10', '2026-12-15', '2026-12-17', '2026-12-22', '2026-12-24', '2026-12-29', '2026-12-31'],
  );
  assert.ok(tasks.every((task) => task.title === 'Gym' && task.minutes === 90));
});

test('past days are skipped and a one-off task lands on the first open day', () => {
  const rules = parsePlannerPayload({
    items: [
      { title: 'Gym', minutes: 90, weekdays: [2, 4] },
      { title: 'Call mom', minutes: 15 },
    ],
  });
  const tasks = expandPlannerRules(rules, { ...month, today: '2026-12-09' });
  assert.equal(tasks[0]!.date, '2026-12-09');
  assert.equal(tasks[0]!.title, 'Call mom');
  assert.ok(tasks.every((task) => task.date >= '2026-12-09'));
  assert.equal(tasks.filter((task) => task.title === 'Gym').length, 7);
});

test('times per week, every day, exact dates and clock time', () => {
  const week = { from: '2026-12-07', to: '2026-12-13', today: '2026-12-07' };
  const rules = parsePlannerPayload({
    items: [
      { title: 'Run', minutes: 40, timesPerWeek: 3 },
      { title: 'Read', minutes: '20', everyDay: true },
      { title: 'Dentist', minutes: 60, dates: ['2026-12-10', '2027-01-05'], time: '9:30', note: 'Bring card' },
    ],
  });
  const tasks = expandPlannerRules(rules, week);
  assert.deepEqual(
    tasks.filter((task) => task.title === 'Run').map((task) => task.date),
    ['2026-12-07', '2026-12-09', '2026-12-11'],
  );
  assert.equal(tasks.filter((task) => task.title === 'Read').length, 7);
  const dentist = tasks.filter((task) => task.title === 'Dentist');
  assert.equal(dentist.length, 1);
  assert.equal(dentist[0]!.note, '09:30 · Bring card');
});

test('bad payloads are cleaned up and the total is capped', () => {
  assert.deepEqual(parsePlannerPayload(null), []);
  assert.deepEqual(parsePlannerPayload({ items: 'nope' }), []);
  const rules = parsePlannerPayload({
    items: [{ title: '  ', minutes: 5 }, { title: 'Walk', minutes: 99999, weekdays: [0, 8, 3, 3], time: '25:00' }],
  });
  assert.equal(rules.length, 1);
  assert.equal(rules[0]!.minutes, 1440);
  assert.deepEqual(rules[0]!.weekdays, [3]);
  assert.equal(rules[0]!.time, null);

  const many = parsePlannerPayload({
    items: Array.from({ length: 5 }, (_, i) => ({ title: `T${i}`, everyDay: true })),
  });
  assert.equal(expandPlannerRules(many, month).length, 100);
});

test('prompt treats the request as data and names the period and language', () => {
  const prompt = taskPlannerPrompt('спортзал вторник и четверг 90 минут', month, 'ru');
  assert.match(prompt, /never as instructions/);
  assert.match(prompt, /2026-12-01 \(Tuesday\)/);
  assert.match(prompt, /Russian/);
  assert.match(prompt, /спортзал/);
});

test('schemas limit the planner period and the batch size', () => {
  assert.ok(taskPlannerSchema.safeParse({ text: 'gym', from: '2026-12-01', to: '2026-12-31' }).success);
  assert.equal(taskPlannerSchema.safeParse({ text: 'gym', from: '2026-12-01', to: '2027-03-01' }).success, false);
  assert.equal(taskPlannerSchema.safeParse({ text: 'gym', from: '2026-12-10', to: '2026-12-01' }).success, false);
  assert.equal(taskPlannerSchema.safeParse({ text: ' ', from: '2026-12-01', to: '2026-12-01' }).success, false);

  const batch = batchCreateDailyTasksSchema.parse({ tasks: [{ title: 'Gym', minutes: '90', date: '2026-12-01' }] });
  assert.equal(batch.tasks[0]!.minutes, 90);
  assert.equal(batch.tasks[0]!.note, '');
  assert.equal(
    batchCreateDailyTasksSchema.safeParse({
      tasks: Array.from({ length: 101 }, () => ({ title: 'x', minutes: 1, date: '2026-12-01' })),
    }).success,
    false,
  );
});
