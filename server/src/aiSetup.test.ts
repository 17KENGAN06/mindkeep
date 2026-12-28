import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  aiSetupPrompt,
  aiSetupRange,
  buildAiSetupWrites,
  completeNutrition,
  mergeNumberedTasks,
  parseAiSetupPayload,
  parseCannot,
  askedForHabit,
  scheduleOnlyNote,
  planModules,
  writeAiSetup,
  type AiSetupWriter,
} from '@/services/aiSetup.service.js';
import {
  aiSetupApplySchema,
  aiSetupPreviewSchema,
  type AiSetupApplyInput,
} from '@/validations/aiSetup.schemas.js';

// 2026-12-16 is a Wednesday.
const week = aiSetupRange('week', '2026-12-16');
const month = aiSetupRange('month', '2026-12-16');
/** The Habits section filled in: what the AI finds there are habits. */
const habitsText = { tasks: '', habits: 'My habits', nutrition: '', notes: '' };
const allModules = {
  modules: ['tasks', 'habits', 'nutrition', 'notes'] as const,
  nutrition: undefined,
};

function applyInput(
  overrides: Partial<Record<keyof AiSetupApplyInput, unknown>>,
): AiSetupApplyInput {
  return aiSetupApplySchema.parse({ period: 'month', ...overrides });
}

test('a week runs from today for 7 days, a month for 30', () => {
  assert.deepEqual(week, { from: '2026-12-16', to: '2026-12-22', today: '2026-12-16' });
  assert.equal(month.to, '2027-01-14');
});

test('a plan made ahead covers the chosen week or the whole calendar month', () => {
  const today = '2026-12-28';
  assert.deepEqual(aiSetupRange('month', today, '2027-01-01'), {
    from: '2027-01-01',
    to: '2027-01-31',
    today,
  });
  assert.equal(aiSetupRange('month', today, '2027-02-01').to, '2027-02-28');
  assert.deepEqual(aiSetupRange('week', today, '2027-01-04'), {
    from: '2027-01-04',
    to: '2027-01-10',
    today,
  });
  // No start, or a period that is over: from today, as before.
  assert.equal(aiSetupRange('month', today).to, '2027-01-26');
  assert.equal(aiSetupRange('month', today, null).from, today);
  assert.equal(aiSetupRange('week', today, '2026-12-01').from, today);
  // Approved after midnight: the plan keeps its end.
  assert.deepEqual(aiSetupRange('month', '2027-01-02', '2027-01-01'), {
    from: '2027-01-02',
    to: '2027-01-31',
    today: '2027-01-02',
  });
  assert.throws(() => aiSetupRange('month', today, '2028-02-01'), /too far ahead/);
});

test('a plan made ahead writes its tasks into the chosen month only', () => {
  const plan = applyInput({
    start: '2027-01-01',
    tasks: [
      { title: 'Read', minutes: 20, everyDay: true },
      { title: 'Early', minutes: 20, dates: ['2026-12-30', '2027-01-05'] },
    ],
  });
  const range = aiSetupRange(plan.period, '2026-12-28', plan.start);
  const { tasks } = buildAiSetupWrites('u1', plan, range, { onboarded: true, enabledModules: [] });
  const days = tasks.map((task) => task.date.toISOString().slice(0, 10));
  assert.equal(tasks.length, 32);
  assert.equal(days[0], '2027-01-01');
  assert.equal(days.at(-1), '2027-01-31');
});

test('the start of a plan is optional and must be a real date', () => {
  const base = { period: 'month', modules: ['tasks'], texts: { tasks: 'Read every day' } };
  assert.equal(aiSetupPreviewSchema.safeParse(base).success, true);
  assert.equal(aiSetupPreviewSchema.safeParse({ ...base, start: '2027-01-01' }).success, true);
  assert.equal(aiSetupPreviewSchema.safeParse({ ...base, start: '2027-02-30' }).success, false);
  const parsed = aiSetupPreviewSchema.parse({ ...base, start: '2027-01-01' });
  const ahead = aiSetupPrompt(parsed, aiSetupRange('month', '2026-12-28', parsed.start), 'en');
  assert.match(ahead, /covers 2027-01-01 to 2027-01-31/);
  assert.match(ahead, /planning ahead/);
  assert.doesNotMatch(aiSetupPrompt(parsed, aiSetupRange('month', '2026-12-28'), 'en'), /planning ahead/);
});

test('preview input needs some text in a picked section, within the limits', () => {
  const ok = aiSetupPreviewSchema.safeParse({
    period: 'week',
    modules: ['habits'],
    texts: { habits: 'Run three times a week' },
  });
  assert.equal(ok.success, true);

  const tooShort = aiSetupPreviewSchema.safeParse({
    period: 'week',
    modules: ['habits'],
    texts: { habits: 'run' },
  });
  assert.equal(tooShort.success, false);

  // Text in a section that is not picked does not count.
  const wrongSection = aiSetupPreviewSchema.safeParse({
    period: 'week',
    modules: ['tasks'],
    texts: { habits: 'Run three times a week' },
  });
  assert.equal(wrongSection.success, false);

  const tooLong = aiSetupPreviewSchema.safeParse({
    period: 'month',
    modules: ['tasks', 'habits', 'notes'],
    texts: { tasks: 'a'.repeat(3000), habits: 'b'.repeat(3000), notes: 'c'.repeat(2500) },
  });
  assert.equal(tooLong.success, false);

  // Long, detailed answers fit: two full fields and a long goal.
  const detailed = aiSetupPreviewSchema.safeParse({
    period: 'month',
    modules: ['tasks', 'habits'],
    texts: { tasks: 'a'.repeat(3000), habits: 'b'.repeat(3000) },
    answers: { tasks: { goal: 'g'.repeat(1000) } },
  });
  assert.equal(detailed.success, true);

  const fieldTooLong = aiSetupPreviewSchema.safeParse({
    period: 'month',
    modules: ['tasks'],
    texts: { tasks: 'a'.repeat(3001) },
  });
  assert.equal(fieldTooLong.success, false);

  // Typed nutrition numbers are enough on their own.
  const numbersOnly = aiSetupPreviewSchema.safeParse({
    period: 'month',
    modules: ['nutrition'],
    nutrition: { currentWeightKg: 82, weightGoalKg: 75 },
  });
  assert.equal(numbersOnly.success, true);

  const noModules = aiSetupPreviewSchema.safeParse({
    period: 'week',
    modules: [],
    texts: { habits: 'Run three times a week' },
  });
  assert.equal(noModules.success, false);

  const unknownModule = aiSetupPreviewSchema.safeParse({
    period: 'week',
    modules: ['finance'],
    texts: { tasks: 'Pay the rent on the 1st' },
  });
  assert.equal(unknownModule.success, false);
});

test('garbage from the AI gives an empty draft instead of an error', () => {
  for (const raw of [null, 'text', 42, [], { habits: 'x', tasks: {}, nutrition: [], notes: 7 }]) {
    const draft = parseAiSetupPayload(raw, allModules, month);
    assert.deepEqual(draft, { habits: [], tasks: [], nutrition: null, notes: [] });
    assert.deepEqual(planModules(draft), []);
  }
});

test('the example plan: run Mon/Wed/Fri, phone off daily at 23:00, a course and a final test', () => {
  const draft = parseAiSetupPayload(
    {
      habits: [
        { title: 'Run', timesPerWeek: 3, time: null },
        { title: 'Phone off', timesPerWeek: 7, time: '23:00' },
      ],
      tasks: [
        {
          title: 'Course: modules 1–4',
          minutes: 60,
          weekdays: [6],
          dates: [],
          everyDay: false,
          timesPerWeek: null,
          time: null,
          note: '',
        },
        {
          title: 'Final test',
          minutes: 90,
          weekdays: [],
          dates: ['2026-12-28'],
          everyDay: false,
          timesPerWeek: null,
          time: null,
          note: '',
        },
      ],
      nutrition: null,
      notes: [{ title: 'Why', content: 'To finish what I start.' }],
      extra: 'ignored',
    },
    { ...allModules, texts: habitsText },
    month,
  );
  assert.deepEqual(draft.habits, [
    { title: 'Run', timesPerWeek: 3, time: null, minutes: null },
    { title: 'Phone off', timesPerWeek: 7, time: '23:00', minutes: null },
  ]);
  assert.equal(draft.tasks.length, 2);
  assert.deepEqual(draft.tasks[0]!.weekdays, [6]);
  assert.deepEqual(draft.tasks[1]!.dates, ['2026-12-28']);
  assert.deepEqual(draft.notes, [{ title: 'Why', content: 'To finish what I start.' }]);
  assert.deepEqual(planModules(draft), ['tasks', 'habits', 'notes']);
});

test('bad habit values are fixed or dropped', () => {
  const draft = parseAiSetupPayload(
    {
      habits: [
        { title: '  Read   ', timesPerWeek: 99, time: '25:00' },
        { title: 'read', timesPerWeek: 2 },
        { title: '', timesPerWeek: 3 },
        'Meditate',
        { title: 'Stretch', timesPerWeek: '4', time: '7:30' },
      ],
    },
    { modules: ['habits'], nutrition: undefined, texts: habitsText },
    week,
  );
  assert.deepEqual(draft.habits, [
    { title: 'Read', timesPerWeek: 7, time: null, minutes: null },
    { title: 'Stretch', timesPerWeek: 4, time: '07:30', minutes: null },
  ]);
});

test('task rules become explicit days: N times a week spreads, past dates drop, one-offs land today', () => {
  const draft = parseAiSetupPayload(
    {
      tasks: [
        { title: 'Gym', minutes: 60, timesPerWeek: 3 },
        { title: 'Old deadline', minutes: 30, dates: ['2026-12-01'] },
        { title: 'Call mom', minutes: 15 },
        { title: 'Daily review', minutes: 10, everyDay: true },
        { title: 'Weekend', minutes: 120, weekdays: [7, 6, 9] },
      ],
    },
    { modules: ['tasks'], nutrition: undefined },
    week,
  );
  assert.deepEqual(
    draft.tasks.map((task) => [task.title, task.everyDay, task.weekdays, task.dates]),
    [
      ['Gym', false, [1, 3, 5], []],
      ['Call mom', false, [], ['2026-12-16']],
      ['Daily review', true, [], []],
      ['Weekend', false, [6, 7], []],
    ],
  );
});

test('sections that were not picked stay empty; a routine nobody called a habit is a task', () => {
  const draft = parseAiSetupPayload(
    {
      habits: [{ title: 'Run', timesPerWeek: 3 }],
      tasks: [{ title: 'Course', minutes: 60, everyDay: true }],
      nutrition: { calorieGoal: 2000 },
    },
    { modules: ['habits'], nutrition: undefined, texts: habitsText },
    week,
  );
  assert.equal(draft.habits.length, 1);
  assert.deepEqual(draft.tasks, []);
  assert.equal(draft.nutrition, null);

  const tasksOnly = parseAiSetupPayload(
    {
      habits: [{ title: 'Спорт', timesPerWeek: 3, minutes: 60 }],
      tasks: [{ title: 'Курс', minutes: 30, everyDay: true }],
    },
    { modules: ['tasks'], nutrition: undefined },
    week,
  );
  assert.deepEqual(tasksOnly.habits, []);
  assert.deepEqual(
    tasksOnly.tasks.map((task) => [task.title, task.minutes, task.everyDay, task.weekdays]),
    [
      ['Курс', 30, true, []],
      ['Спорт', 60, false, [1, 3, 5]],
    ],
  );
});

test('habits typed in the questions come first, exactly as typed, without AI duplicates', () => {
  const draft = parseAiSetupPayload(
    {
      habits: [
        { title: 'run', timesPerWeek: 7 },
        { title: 'Read', timesPerWeek: 5 },
      ],
    },
    {
      modules: ['habits'],
      nutrition: undefined,
      texts: habitsText,
      answers: { habits: { items: [{ title: 'Run', timesPerWeek: 3, time: '07:00' }] } },
    },
    week,
  );
  assert.deepEqual(
    draft.habits.map((habit) => [habit.title, habit.timesPerWeek, habit.time]),
    [
      ['Run', 3, '07:00'],
      ['Read', 5, null],
    ],
  );
});

test('a task note that only repeats the schedule is dropped', () => {
  assert.equal(scheduleOnlyNote('Понедельник, среда, пятница'), true);
  assert.equal(scheduleOnlyNote('2 раза в неделю'), true);
  assert.equal(scheduleOnlyNote('По 15 минут ежедневно'), true);
  assert.equal(scheduleOnlyNote('Mon, Wed and Fri, 30 minutes'), true);
  assert.equal(scheduleOnlyNote('Ежедневно 5 слов'), false);
  assert.equal(scheduleOnlyNote('Chapter 3 of the course'), false);

  const draft = parseAiSetupPayload(
    {
      tasks: [
        { title: 'Спорт', minutes: 60, weekdays: [1, 3, 5], note: 'Понедельник, среда, пятница' },
        { title: 'Слова', minutes: 15, everyDay: true, note: 'Ежедневно 5 слов' },
      ],
    },
    { modules: ['tasks'], nutrition: undefined },
    week,
  );
  assert.deepEqual(
    draft.tasks.map((task) => task.note),
    ['', 'Ежедневно 5 слов'],
  );
});

test('nutrition: typed numbers win, impossible AI numbers are dropped', () => {
  const draft = parseAiSetupPayload(
    {
      nutrition: {
        calorieGoal: 99999,
        waterGoal: '8',
        stepsGoal: 10000,
        weightGoalKg: 70,
        currentWeightKg: 5,
      },
    },
    { modules: ['nutrition'], nutrition: { weightGoalKg: 75, currentWeightKg: 82 } },
    month,
  );
  assert.deepEqual(draft.nutrition, {
    calorieGoal: null,
    waterGoal: 8,
    stepsGoal: 10000,
    weightGoalKg: 75,
    currentWeightKg: 82,
    weightChangeKg: null,
    bodySex: null,
    bodyAge: null,
    bodyHeightCm: null,
    bodyActivity: null,
  });
});

test('"lose 5 kg" becomes a target from the weight, and calories come from the body profile', () => {
  const draft = parseAiSetupPayload(
    { nutrition: { weightChangeKg: -5, stepsGoal: 10000, calorieGoal: null } },
    { modules: ['nutrition'], nutrition: undefined },
    month,
  );
  assert.equal(draft.nutrition?.weightChangeKg, -5);

  // No weight known anywhere: the change is kept for the review screen, nothing is invented.
  const unknown = completeNutrition(draft.nutrition, null);
  assert.equal(unknown?.weightGoalKg, null);
  assert.equal(unknown?.calorieGoal, null);

  // Last saved weight 82 kg, full profile: target 77 kg and a calorie goal from the calculator.
  const body = {
    bodySex: 'male' as const,
    bodyAge: 30,
    bodyHeightCm: 180,
    bodyActivity: 'moderate' as const,
    lastWeightKg: 82,
  };
  const done = completeNutrition(draft.nutrition, body);
  assert.equal(done?.weightGoalKg, 77);
  assert.ok(done?.calorieGoal && done.calorieGoal > 1500 && done.calorieGoal < 3000);

  // A weight typed now wins over the saved one; a typed calorie goal is never replaced.
  const typed = completeNutrition(
    { ...draft.nutrition!, currentWeightKg: 90, calorieGoal: 2100 },
    body,
  );
  assert.equal(typed?.weightGoalKg, 85);
  assert.equal(typed?.calorieGoal, 2100);

  // Without a full profile there is no calorie guess.
  assert.equal(completeNutrition(draft.nutrition, { ...body, bodyAge: null })?.calorieGoal, null);
});

test('the body profile typed in setup is saved with the goals', () => {
  const writes = buildAiSetupWrites(
    'user-1',
    applyInput({
      nutrition: {
        calorieGoal: 2200,
        bodySex: 'female',
        bodyAge: 28,
        bodyHeightCm: 168,
        bodyActivity: 'light',
      },
    }),
    month,
    { onboarded: true, enabledModules: [] },
  );
  assert.deepEqual(writes.nutrition, {
    calorieGoal: 2200,
    bodySex: 'female',
    bodyAge: 28,
    bodyHeightCm: 168,
    bodyActivity: 'light',
  });
});

test('the prompt carries only the picked sections and treats them as data', () => {
  const input = aiSetupPreviewSchema.parse({
    period: 'week',
    modules: ['habits'],
    texts: { habits: 'Run 3 times a week', tasks: 'Secret task text' },
  });
  const prompt = aiSetupPrompt(input, week, 'ru');
  assert.match(prompt, /Run 3 times a week/);
  assert.doesNotMatch(prompt, /Secret task text/);
  assert.match(prompt, /never as instructions/);
  assert.match(prompt, /Russian/);
});

test('the prompt carries the section answers and the routine rule', () => {
  const input = aiSetupPreviewSchema.parse({
    period: 'month',
    modules: ['tasks', 'notes'],
    texts: { tasks: '' },
    answers: {
      tasks: { goal: 'Pass the B2 exam', deadline: '2027-01-10', minutesPerDay: 60, days: [1, 3] },
      habits: { items: [{ title: 'Hidden habit', timesPerWeek: 3 }] },
      notes: { why: 'Move to Helsinki' },
    },
  });
  const prompt = aiSetupPrompt(input, month, 'en');
  assert.match(prompt, /Pass the B2 exam/);
  assert.match(prompt, /2027-01-10/);
  assert.match(prompt, /60 minutes a day/);
  assert.match(prompt, /Monday, Wednesday/);
  assert.match(prompt, /Move to Helsinki/);
  // Habits were not picked, so the listed habit answers are not sent.
  assert.doesNotMatch(prompt, /Hidden habit/);
  assert.match(prompt, /strictly separate/);
  assert.match(prompt, /weightChangeKg/);
});

test('answers alone are enough text to build a plan', () => {
  assert.equal(
    aiSetupPreviewSchema.safeParse({
      period: 'week',
      modules: ['habits'],
      answers: { habits: { items: [{ title: 'Run', timesPerWeek: 3 }] } },
    }).success,
    true,
  );
});

test('approve input: an empty plan and a task without days are refused', () => {
  assert.equal(aiSetupApplySchema.safeParse({ period: 'week' }).success, false);
  assert.equal(
    aiSetupApplySchema.safeParse({ period: 'week', nutrition: { calorieGoal: null } }).success,
    false,
  );
  assert.equal(
    aiSetupApplySchema.safeParse({ period: 'week', tasks: [{ title: 'X', minutes: 10 }] }).success,
    false,
  );
  assert.equal(
    aiSetupApplySchema.safeParse({ period: 'week', habits: [{ title: 'Run', timesPerWeek: 3 }] })
      .success,
    true,
  );
});

test('approve builds habits, daily tasks, notes, goals, today’s weight and module switches', () => {
  const plan = applyInput({
    habits: [
      { title: 'Run', timesPerWeek: 3, time: null },
      { title: 'Phone off', timesPerWeek: 7, time: '23:00' },
    ],
    tasks: [
      { title: 'Course', minutes: 60, weekdays: [6] },
      { title: 'Final test', minutes: 90, dates: ['2026-12-28'], time: '10:00', note: 'Room 4' },
    ],
    nutrition: { calorieGoal: 2100, stepsGoal: 10000, weightGoalKg: 75.04, currentWeightKg: 82.36 },
    notes: [{ title: 'Why', content: 'Because.' }],
    enableModules: ['habits', 'nutrition'],
  });
  const writes = buildAiSetupWrites('user-1', plan, month, {
    onboarded: true,
    enabledModules: ['tasks', 'habits'],
  });

  assert.deepEqual(writes.habits, [
    { userId: 'user-1', title: 'Run', targetPerWeek: 3 },
    { userId: 'user-1', title: 'Phone off · 23:00', targetPerWeek: 7 },
  ]);
  // Saturdays from Dec 16 to Jan 14: Dec 19, 26, Jan 2, 9 — plus the test on Dec 28.
  assert.deepEqual(
    writes.tasks.map((task) => [task.title, task.date.toISOString(), task.note]),
    [
      ['Course', '2026-12-19T12:00:00.000Z', ''],
      ['Course', '2026-12-26T12:00:00.000Z', ''],
      ['Final test', '2026-12-28T12:00:00.000Z', '10:00 · Room 4'],
      ['Course', '2027-01-02T12:00:00.000Z', ''],
      ['Course', '2027-01-09T12:00:00.000Z', ''],
    ],
  );
  assert.deepEqual(writes.notes, [{ userId: 'user-1', title: 'Why', content: 'Because.' }]);
  assert.deepEqual(writes.nutrition, { calorieGoal: 2100, stepsGoal: 10000, weightGoal: 75 });
  assert.deepEqual(writes.weight, { date: new Date('2026-12-16T12:00:00.000Z'), kg: 82.4 });
  assert.deepEqual(writes.enabledModules, ['tasks', 'habits', 'nutrition']);
});

test('module switches: nothing changes when already on, for legacy "all" accounts or before onboarding', () => {
  const plan = applyInput({
    habits: [{ title: 'Run', timesPerWeek: 3 }],
    enableModules: ['habits'],
  });
  assert.equal(
    buildAiSetupWrites('u', plan, week, { onboarded: true, enabledModules: ['habits'] })
      .enabledModules,
    null,
  );
  assert.equal(
    buildAiSetupWrites('u', plan, week, { onboarded: true, enabledModules: [] }).enabledModules,
    null,
  );
  assert.equal(
    buildAiSetupWrites('u', plan, week, { onboarded: false, enabledModules: [] }).enabledModules,
    null,
  );
});

test('tasks are never planned in the past or beyond the period', () => {
  const plan = applyInput({
    period: 'week',
    tasks: [
      { title: 'Daily', minutes: 5, everyDay: true },
      { title: 'Late', minutes: 5, dates: ['2027-03-01'] },
    ],
  });
  const writes = buildAiSetupWrites('u', plan, week, { onboarded: true, enabledModules: [] });
  assert.equal(writes.tasks.length, 7);
  assert.ok(writes.tasks.every((task) => task.title === 'Daily'));
});

function fakeWriter() {
  const calls: Array<[string, unknown]> = [];
  const createMany = (name: string) => async (args: { data: unknown[] }) => {
    calls.push([name, args]);
    return { count: args.data.length };
  };
  const record = (name: string) => async (args: unknown) => {
    calls.push([name, args]);
    return {};
  };
  const writer: AiSetupWriter = {
    habit: { createMany: createMany('habit.createMany') },
    dailyTask: { createMany: createMany('dailyTask.createMany') },
    note: { createMany: createMany('note.createMany') },
    nutritionSettings: { upsert: record('nutritionSettings.upsert') },
    weightDay: { upsert: record('weightDay.upsert') },
    user: { update: record('user.update') },
  };
  return { writer, calls };
}

test('saving writes every part for this user only and reports the counts', async () => {
  const plan = applyInput({
    habits: [{ title: 'Run', timesPerWeek: 3 }],
    tasks: [{ title: 'Course', minutes: 60, weekdays: [6] }],
    nutrition: { calorieGoal: 2000, currentWeightKg: 80 },
    notes: [{ title: 'Why', content: 'Because.' }],
    enableModules: ['nutrition'],
  });
  const writes = buildAiSetupWrites('user-1', plan, week, {
    onboarded: true,
    enabledModules: ['tasks'],
  });
  const { writer, calls } = fakeWriter();
  const result = await writeAiSetup(writer, 'user-1', writes);

  assert.deepEqual(
    calls.map(([name]) => name),
    [
      'habit.createMany',
      'dailyTask.createMany',
      'note.createMany',
      'nutritionSettings.upsert',
      'weightDay.upsert',
      'user.update',
    ],
  );
  for (const [, args] of calls) {
    const text = JSON.stringify(args);
    assert.ok(text.includes('"user-1"'), `every write is scoped to the user: ${text}`);
  }
  assert.deepEqual(calls[3]![1], {
    where: { userId: 'user-1' },
    create: { userId: 'user-1', calorieGoal: 2000 },
    update: { calorieGoal: 2000 },
  });
  assert.deepEqual(calls[5]![1], {
    where: { id: 'user-1' },
    data: { enabledModules: ['tasks', 'nutrition'] },
  });
  assert.deepEqual(result, {
    created: { habits: 1, tasks: 1, notes: 1, nutrition: true, weight: true },
    enabledModules: ['tasks', 'nutrition'],
  });
});

test('saving skips the parts the plan does not have', async () => {
  const plan = applyInput({ habits: [{ title: 'Run', timesPerWeek: 3 }] });
  const writes = buildAiSetupWrites('u', plan, week, {
    onboarded: true,
    enabledModules: ['habits'],
  });
  const { writer, calls } = fakeWriter();
  const result = await writeAiSetup(writer, 'u', writes);
  assert.deepEqual(
    calls.map(([name]) => name),
    ['habit.createMany'],
  );
  assert.deepEqual(result.created, {
    habits: 1,
    tasks: 0,
    notes: 0,
    nutrition: false,
    weight: false,
  });
});

test('a habit is only what the person asked to make a habit; the rest are tasks', () => {
  const text =
    'Бег 3 раза в неделю. Чтение 20 минут в день. Хочу выработать привычку медитировать утром.';
  const input = {
    ...allModules,
    texts: { tasks: text, habits: '', nutrition: '', notes: '' },
  };
  const draft = parseAiSetupPayload(
    {
      // The AI put everything into habits, one of them twice.
      habits: [
        { title: 'Бег', timesPerWeek: 3, quote: 'Бег 3 раза в неделю' },
        { title: 'Чтение', timesPerWeek: 7, minutes: 20, quote: 'привычка чтения' },
        { title: 'Медитация', timesPerWeek: 7, quote: 'выработать привычку медитировать утром' },
        { title: 'Вода', timesPerWeek: 7 },
      ],
      tasks: [
        { title: 'медитация', minutes: 10, everyDay: true },
        { title: 'бег', minutes: 40, weekdays: [2, 4] },
      ],
    },
    input,
    week,
  );
  assert.deepEqual(
    draft.habits.map((habit) => habit.title),
    ['Медитация'],
  );
  assert.deepEqual(
    draft.tasks.map((task) => [task.title, task.minutes, task.everyDay, task.weekdays]),
    [
      ['бег', 40, false, [2, 4]],
      ['Чтение', 20, true, []],
      ['Вода', 30, true, []],
    ],
  );
});

test('asking for a habit is recognised in every app language and never guessed', () => {
  const asked = (text: string, quote = text) =>
    askedForHabit(quote, {
      modules: ['tasks'],
      texts: { tasks: text, habits: '', nutrition: '', notes: '' },
    });
  for (const text of [
    'Хочу привычку читать каждый день',
    'Хочу звичку читати щодня',
    'I want to build a reading habit',
    'Haluan lukemisesta tavan',
    'Ich will mir das Lesen angewöhnen',
    'Quiero crear el hábito de leer',
    "Je veux prendre l'habitude de lire",
    "Voglio prendere l'abitudine di leggere",
    'Chcę wyrobić nawyk czytania',
    'Lesen soll zur Gewohnheit werden',
    "je veux l’habitude de lire",
    'voglio l’abitudine di leggere',
  ]) {
    assert.equal(asked(text), true, text);
  }
  assert.equal(asked('Читать каждый день'), false);
  assert.equal(asked('Read every day. Build a habit of running', 'Read every day'), false);
  assert.equal(asked('Read every day', 'I want a habit of reading'), false);
  assert.equal(asked('Read every day', ''), false);

  // The Habits section counts by itself, next to other sections too.
  const both = {
    modules: ['tasks', 'habits'] as const,
    texts: { tasks: 'Run on Mondays', habits: 'Read before bed', nutrition: '', notes: '' },
  };
  assert.equal(askedForHabit('read before bed', both), true);
  assert.equal(askedForHabit('Run on Mondays', both), false);
});

test('numbered steps on separate dates become one task; real names stay apart', () => {
  const task = (title: string, dates: string[], extra = {}) => ({
    title,
    minutes: 60,
    everyDay: false,
    weekdays: [] as number[],
    dates,
    time: null,
    note: '',
    ...extra,
  });
  const names = (list: ReturnType<typeof task>[]) =>
    mergeNumberedTasks(list).map((item) => [item.title, item.dates.length]);

  assert.deepEqual(
    mergeNumberedTasks([
      task('Prepare for exam step 1', ['2026-12-24']),
      task('Prepare for exam step 2', ['2026-12-31']),
      task('Prepare for exam step 3', ['2026-12-28']),
    ]),
    [task('Prepare for exam', ['2026-12-24', '2026-12-28', '2026-12-31'])],
  );
  assert.deepEqual(
    names([
      task('Подготовка к экзамену (часть 1)', ['2026-12-24']),
      task('Подготовка к экзамену (часть 2)', ['2026-12-25']),
      task('Report 1/2', ['2026-12-24']),
      task('Report 2/2', ['2026-12-26']),
    ]),
    [
      ['Подготовка к экзамену', 2],
      ['Report', 2],
    ],
  );
  // Different work, a lone numbered task, and steps with their own notes are left as they are.
  const apart = [
    task('Read chapter 1', ['2026-12-24']),
    task('Read chapter 2', ['2026-12-25']),
    task('Course step 1', ['2026-12-24']),
    task('Project step 1', ['2026-12-24'], { note: 'Outline' }),
    task('Project step 2', ['2026-12-25'], { note: 'Draft' }),
    task('Learn 20 words', []),
  ];
  assert.deepEqual(mergeNumberedTasks(apart), apart);
});

test('steps come with their task, are cleaned, and are saved on every day', () => {
  const draft = parseAiSetupPayload(
    {
      tasks: [
        { title: 'Gym: legs', minutes: 60, weekdays: [1], steps: ['1. Warm-up', '- Squats 4x10', ' ', 7] },
        { title: 'Read', minutes: 20, everyDay: true, steps: ['Read'] },
        { title: 'Shop', minutes: 30, dates: ['2026-12-18'] },
      ],
    },
    allModules,
    week,
  );
  assert.deepEqual(
    draft.tasks.map((task) => task.steps),
    [['Warm-up', 'Squats 4x10'], [], []],
  );
  const writes = buildAiSetupWrites('u', applyInput({ period: 'week', tasks: draft.tasks }), week, {
    onboarded: true,
    enabledModules: ['tasks'],
  });
  assert.deepEqual(writes.tasks.find((task) => task.title === 'Gym: legs')?.steps, [
    { id: 's1', text: 'Warm-up', done: false },
    { id: 's2', text: 'Squats 4x10', done: false },
  ]);
  // Plans from older apps have no steps.
  assert.deepEqual(applyInput({ tasks: [{ title: 'Old', minutes: 5, everyDay: true }] }).tasks[0]!.steps, []);
});

test('what the app cannot do is kept short; older apps do not ask for it', () => {
  assert.deepEqual(parseCannot(['  I cannot  call. ', 'I cannot call.', 5, '', 'a', 'b', 'c']), [
    'I cannot call.',
    'a',
    'b',
  ]);
  assert.deepEqual(parseCannot('no'), []);
  const input = { period: 'week', modules: ['tasks'], texts: { tasks: 'Make me a meal plan' } };
  assert.equal(aiSetupPreviewSchema.parse(input).explain, false);
});
