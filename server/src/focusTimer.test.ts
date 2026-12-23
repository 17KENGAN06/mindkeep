import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  divideTime,
  elapsedSeconds,
  endsAt,
  EXTEND_SECONDS,
  extend,
  isAbandoned,
  isOver,
  pause,
  restAfter,
  resume,
  startRest,
  startWork,
  trackedTime,
} from '@/services/focusTimer.js';
import { focusActionSchema } from '@/validations/focus.schemas.js';

const T0 = new Date('2026-12-23T10:00:00.000Z');
const later = (seconds: number) => new Date(T0.getTime() + seconds * 1000);
const task = (over = {}) => ({
  minutes: 120,
  splitCount: 4,
  splitDone: 0,
  partSeconds: [] as number[],
  spentSeconds: 0,
  ...over,
});

test('a split task runs one part at a time: 2 h in 4 parts = 30 minutes each', () => {
  const state = startWork(task({ splitDone: 2 }), T0);
  assert.equal(state.part, 2);
  assert.equal(state.planSeconds, 1800);
  assert.deepEqual(endsAt(state), later(1800));
  assert.equal(isOver(state, later(1799)), false);
  assert.equal(isOver(state, later(1800)), true);
});

test('pause keeps the time and a forgotten timer never counts more than planned', () => {
  const paused = pause(startWork(task(), T0), later(600));
  assert.equal(endsAt(paused), null);
  assert.equal(elapsedSeconds(paused, later(9999)), 600);
  const again = resume(paused, later(5000));
  assert.deepEqual(endsAt(again), later(5000 + 1200));
  assert.equal(elapsedSeconds(again, later(99999)), 1800);
});

test('tracked time is set per part, so writing it twice changes nothing', () => {
  const state = startWork(task({ splitDone: 1, partSeconds: [1700], spentSeconds: 1700 }), T0);
  const once = trackedTime({ partSeconds: [1700], spentSeconds: 1700 }, state, later(900));
  assert.deepEqual(once, { partSeconds: [1700, 900], spentSeconds: 2600 });
  assert.deepEqual(trackedTime(once, state, later(900)), once);
  assert.deepEqual(trackedTime(once, startRest(2, T0, 300), later(200)), once);
});

test('starting again continues the part; when its time is used up, 10 minutes are added', () => {
  const resumed = startWork(task({ partSeconds: [600], spentSeconds: 600 }), T0);
  assert.deepEqual(endsAt(resumed), later(1200));
  const used = startWork(task({ partSeconds: [1800], spentSeconds: 1800 }), T0);
  assert.deepEqual(endsAt(used), later(EXTEND_SECONDS));
});

test('the rest follows the work done, not the number of parts', () => {
  const rests = (minutes: number, splitCount: number) =>
    Array.from({ length: splitCount }, (_, part) => restAfter({ minutes, splitCount }, part) / 60);
  assert.deepEqual(rests(15, 3), [0, 0, 0]);
  assert.deepEqual(rests(30, 3), [0, 0, 0]);
  assert.deepEqual(rests(60, 4), [0, 5, 0, 0]);
  assert.deepEqual(rests(60, 3), [4, 4, 0]);
  assert.deepEqual(rests(40, 2), [4, 0]);
  assert.deepEqual(rests(90, 5), [4, 4, 4, 4, 0]);
  assert.deepEqual(rests(120, 4), [5, 5, 5, 0]);
  assert.deepEqual(rests(25, 1), [0]);
});

test('dividing anew keeps the time worked', () => {
  const divide = (minutes: number, splitCount: number, spentSeconds: number) =>
    divideTime({ minutes, splitCount, spentSeconds });
  assert.deepEqual(divide(15, 1, 480), { partSeconds: [480], splitDone: 0 });
  assert.deepEqual(divide(15, 3, 480), { partSeconds: [300, 180], splitDone: 1 });
  assert.deepEqual(divide(15, 3, 600), { partSeconds: [300, 300], splitDone: 2 });
  assert.deepEqual(divide(15, 3, 1200), { partSeconds: [300, 300, 600], splitDone: 2 });
  assert.deepEqual(divide(15, 3, 0), { partSeconds: [], splitDone: 0 });
  const again = startWork(
    task({ minutes: 15, splitCount: 3, spentSeconds: 480, ...divide(15, 3, 480) }),
    T0,
  );
  assert.equal(again.part, 1);
  assert.deepEqual(endsAt(again), later(120));
});

test('ten more minutes after the time is up start from now', () => {
  const state = startWork(task({ minutes: 25, splitCount: 1 }), T0);
  const longer = extend(state, later(4000));
  assert.equal(elapsedSeconds(longer, later(4000)), 1500);
  assert.deepEqual(endsAt(longer), later(4000 + EXTEND_SECONDS));
});

test('a timer left alone for half a day is abandoned', () => {
  const state = startWork(task(), T0);
  assert.equal(isAbandoned(state, T0, later(3600)), false);
  assert.equal(isAbandoned(state, T0, later(1800 + 13 * 3600)), true);
  assert.equal(isAbandoned(pause(state, later(60)), later(60), later(3600)), false);
  assert.equal(isAbandoned(pause(state, later(60)), later(60), later(14 * 3600)), true);
});

test('actions: start names a task, the others a revision', () => {
  assert.equal(focusActionSchema.safeParse({ action: 'start', taskId: 't1' }).success, true);
  const free = { action: 'startFree', title: 'Game', minutes: 60, breaks: true };
  assert.equal(focusActionSchema.safeParse(free).success, true);
  assert.equal(focusActionSchema.safeParse({ ...free, minutes: 0 }).success, false);
  assert.equal(focusActionSchema.safeParse({ ...free, parts: 3 }).success, true);
  assert.equal(focusActionSchema.safeParse({ ...free, parts: 1 }).success, false);
  assert.equal(focusActionSchema.safeParse({ action: 'pause', rev: 3 }).success, true);
  assert.equal(focusActionSchema.safeParse({ action: 'pause' }).success, false);
  assert.equal(focusActionSchema.safeParse({ action: 'reset', rev: 1 }).success, false);
});
