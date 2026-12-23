import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALL_APP_MODULES, type AppModule } from '@/config/appModules.js';
import { buildDiarySummary, type DiarySummaryInput } from '@/services/diary.service.js';
import { getDayBoundsForDateKey } from '@/utils/timezone.js';
import {
  diaryRangeQuerySchema,
  diaryReminderSchema,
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
    minutesTracked: 0,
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

import {
  buildInsights,
  isHeavyDay,
  todayHint,
  weekdayPatterns,
  type DiaryMark,
  lastWeekStart,
  loadNorm,
  overloadSignal,
  weekStats,
  type DayFact,
} from '@/services/diaryInsights.js';

function shift(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

/** Facts for the `count` days before and including `end`, built by `make(daysAgo)`. */
function facts(end: string, count: number, make: (daysAgo: number) => Partial<DayFact>): Map<string, DayFact> {
  const map = new Map<string, DayFact>();
  for (let ago = count - 1; ago >= 0; ago -= 1) {
    const date = shift(end, -ago);
    map.set(date, {
      date,
      minutes: 0,
      minutesPlanned: 0,
      tasksDone: 0,
      goalsDone: 0,
      goalsTotal: 0,
      mood: null,
      energy: null,
      load: null,
      ...make(ago),
    });
  }
  return map;
}

const TODAY = '2026-12-21'; // a Monday

test('the norm is the median of worked days in the four weeks before, from five days on', () => {
  const few = facts(TODAY, 30, (ago) => ({ minutes: ago >= 1 && ago <= 4 ? 300 : 0 }));
  assert.equal(loadNorm(few, TODAY), null);
  const usual = facts(TODAY, 30, (ago) => ({ minutes: ago === 0 ? 999 : ago % 7 === 0 ? 0 : 240 + (ago % 3) * 30 }));
  assert.equal(loadNorm(usual, TODAY), 270);
});

test('a heavy day is a marked heavy load or well above the norm (never under two hours)', () => {
  const day = (minutes: number, load: number | null = null) => ({ ...facts(TODAY, 1, () => ({}))!.get(TODAY)!, minutes, load });
  assert.equal(isHeavyDay(day(0, 3), null), true);
  assert.equal(isHeavyDay(day(300), 240), true);
  assert.equal(isHeavyDay(day(290), 240), false);
  assert.equal(isHeavyDay(day(110), 60), false);
  assert.equal(isHeavyDay(day(500), null), false);
});

test('three heavy days with falling energy raise the "tired" signal', () => {
  const map = facts(TODAY, 40, (ago) =>
    ago <= 2
      ? { minutes: 420, tasksDone: 6, energy: ago === 0 ? 2 : 3 }
      : { minutes: ago % 7 === 0 ? 0 : 240, energy: 4 },
  );
  const signal = overloadSignal(map, TODAY);
  assert.ok(signal);
  assert.equal(signal.kind, 'tired');
  assert.equal(signal.streak, 3);
  assert.equal(signal.from, '2026-12-19');
  assert.equal(signal.minutes, 1260);
  assert.equal(signal.tasksDone, 18);
  assert.equal(signal.normMinutes, 240);
  assert.equal(signal.percentAbove, 75);
  assert.equal(signal.energyUsual, 4);
  assert.equal(signal.energyNow, 2.5);
});

test('a light today does not break a streak that ended yesterday', () => {
  const map = facts(TODAY, 40, (ago) => (ago >= 1 && ago <= 3 ? { minutes: 420, load: 3 } : { minutes: ago === 0 ? 0 : 240 }));
  const signal = overloadSignal(map, TODAY);
  assert.equal(signal?.kind, 'heavy');
  assert.equal(signal?.to, '2026-12-20');
});

test('heavy days that still feel fine, or only two of them, raise nothing', () => {
  const fine = facts(TODAY, 40, (ago) => (ago <= 3 ? { minutes: 420, energy: 4 } : { minutes: 240, energy: 4 }));
  assert.equal(overloadSignal(fine, TODAY), null);
  const short = facts(TODAY, 40, (ago) => (ago <= 1 ? { minutes: 420, energy: 1 } : { minutes: 240, energy: 4 }));
  assert.equal(overloadSignal(short, TODAY), null);
});

test('weeks: last week starts on the Monday before, with totals, moods and the best day', () => {
  assert.equal(lastWeekStart(TODAY), '2026-12-14');
  assert.equal(lastWeekStart('2026-12-27'), '2026-12-14');
  const map = facts(TODAY, 14, (ago) => ({
    goalsDone: ago === 3 ? 5 : 2,
    goalsTotal: 5,
    tasksDone: 1,
    minutes: 60,
    mood: ago === 3 ? 5 : 3,
    energy: 3,
  }));
  const week = weekStats(map, '2026-12-14');
  assert.equal(week.to, '2026-12-20');
  assert.equal(week.goalsTotal, 35);
  assert.equal(week.goalsDone, 17);
  assert.equal(week.bestDay, '2026-12-18');
  assert.deepEqual(week.moods, [0, 0, 6, 0, 1]);
  assert.equal(week.marked, 7);
});

test('insights carry four weeks of chart days, filled in where nothing happened', () => {
  const insights = buildInsights(new Map(), TODAY);
  assert.equal(insights.days.length, 28);
  assert.equal(insights.days.at(-1)?.date, TODAY);
  assert.equal(insights.overload, null);
  assert.equal(insights.normMinutes, null);
});

/** Marks for `weeks` weeks before TODAY (a Monday): energy per weekday from `energy[weekday-1]`. */
function marksFor(weeks: number, energy: number[], mood = 3): DiaryMark[] {
  const marks: DiaryMark[] = [];
  for (let ago = weeks * 7; ago >= 1; ago -= 1) {
    const date = shift(TODAY, -ago);
    const weekday = ((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
    marks.push({ date, mood: weekday === 6 ? 5 : mood, energy: energy[weekday - 1]! });
  }
  return marks;
}

test('patterns find weekdays with less energy and the best day, from 14 check-ins on', () => {
  const patterns = weekdayPatterns(marksFor(4, [4, 2, 4, 4, 4, 4, 4]));
  assert.equal(patterns.checkins, 28);
  assert.equal(patterns.ready, true);
  assert.deepEqual(patterns.lowEnergyWeekdays, [2]);
  assert.equal(patterns.weekdays[1]?.energy, 2);
  assert.equal(patterns.bestWeekday, 6);

  const early = weekdayPatterns(marksFor(1, [4, 2, 4, 4, 4, 4, 4]));
  assert.equal(early.ready, false);
  assert.deepEqual(early.lowEnergyWeekdays, [], 'one Tuesday is not a pattern');
});

test('today hint: after a heavy day, on a low-energy weekday, never with the overload card', () => {
  const tuesday = '2026-12-22';
  const patterns = weekdayPatterns(marksFor(4, [4, 2, 4, 4, 4, 4, 4]));
  const calm = facts(tuesday, 40, () => ({ minutes: 240 }));
  assert.deepEqual(todayHint(calm, tuesday, patterns, null), {
    kind: 'lowEnergyDay',
    weekday: 2,
    energy: 2,
    usualEnergy: 3.7,
  });

  const heavy = facts(tuesday, 40, (ago) => ({ minutes: ago === 1 ? 480 : 240 }));
  assert.equal(todayHint(heavy, tuesday, patterns, null)?.kind, 'afterHeavy');

  const saturday = '2026-12-26';
  assert.deepEqual(todayHint(facts(saturday, 40, () => ({ minutes: 240 })), saturday, patterns, null), {
    kind: 'goodDay',
    weekday: 6,
  });

  const signal = overloadSignal(facts(TODAY, 40, (ago) => (ago <= 2 ? { minutes: 420, energy: 1 } : { minutes: 240, energy: 4 })), TODAY);
  assert.ok(signal);
  assert.equal(todayHint(calm, tuesday, patterns, signal), null);
  assert.equal(todayHint(calm, tuesday, weekdayPatterns(marksFor(1, [4, 2, 4, 4, 4, 4, 4])), null), null);
});

test('reminder: a real time of day or null', () => {
  for (const time of ['00:00', '21:00', '23:59', null]) {
    assert.equal(diaryReminderSchema.safeParse({ time }).success, true, String(time));
  }
  for (const time of ['24:00', '9:00', '21:60', '', 21, undefined]) {
    assert.equal(diaryReminderSchema.safeParse({ time }).success, false, String(time));
  }
});
