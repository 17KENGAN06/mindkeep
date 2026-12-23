import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isPushEndpoint } from '@/config/webPush.js';
import { dueReminders } from '@/jobs/pushReminderJob.js';
import { APP_LOCALES } from '@/services/emailCopy.js';
import { reminderPushCopy } from '@/services/reminderPushCopy.js';
import { currentWaterSlot, isFresh } from '@/services/reminderSlots.js';
import {
  reminderDeviceParamsSchema,
  reminderDeviceSchema,
  reminderScheduleSchema,
} from '@/validations/reminderDevice.schemas.js';

const schedule = { diaryAt: '21:00', waterFrom: '09:00', waterTo: '21:00', waterEvery: 120 };

test('water slots start at the first hour, step evenly and end with the day', () => {
  assert.equal(currentWaterSlot(schedule, '08:59'), null);
  assert.equal(currentWaterSlot(schedule, '09:00'), '09:00');
  assert.equal(currentWaterSlot(schedule, '10:59'), '09:00');
  assert.equal(currentWaterSlot(schedule, '11:00'), '11:00');
  assert.equal(currentWaterSlot(schedule, '23:30'), '21:00');
  assert.equal(
    currentWaterSlot({ ...schedule, waterTo: '20:00', waterEvery: 90 }, '22:00'),
    '19:30',
  );
});

test('a reminder is fresh only for the first minutes', () => {
  assert.equal(isFresh('11:00', '11:00', 10), true);
  assert.equal(isFresh('11:00', '11:09', 10), true);
  assert.equal(isFresh('11:00', '11:10', 10), false);
  assert.equal(isFresh('11:00', '10:59', 10), false);
});

const target = {
  water: true,
  diary: true,
  lastWaterKey: null as string | null,
  lastDiaryKey: null as string | null,
  user: {
    id: 'u1',
    timezone: 'Europe/Helsinki',
    enabledModules: [] as string[],
    diaryReminderTime: null as string | null,
    reminderSchedule: schedule,
  },
};
// Helsinki is UTC+2 in December.
const at = (clock: string) => new Date(`2026-12-23T${clock}:00.000Z`);

test('due reminders follow the account clock and go out once', () => {
  assert.deepEqual(dueReminders(target, at('08:59')), []);
  assert.deepEqual(dueReminders(target, at('09:03')), [{ kind: 'water', key: '2026-12-23 11:00' }]);
  assert.deepEqual(dueReminders({ ...target, lastWaterKey: '2026-12-23 11:00' }, at('09:04')), []);
  assert.deepEqual(
    dueReminders(target, at('19:00')).map((due) => due.kind),
    ['water', 'diary'],
  );
  const asked = { ...target, water: false, lastDiaryKey: '2026-12-23 20:00' };
  assert.deepEqual(dueReminders(asked, at('19:00')), []);
});

test('a switched-off section or device stays silent', () => {
  const only = (enabledModules: string[]) => ({
    ...target,
    user: { ...target.user, enabledModules },
  });
  assert.deepEqual(dueReminders(only(['tasks']), at('19:00')), []);
  assert.deepEqual(
    dueReminders(only(['notes']), at('19:00')).map((due) => due.kind),
    ['diary'],
  );
  assert.deepEqual(dueReminders({ ...target, water: false, diary: false }, at('19:00')), []);
});

test('without a saved schedule the diary keeps the time chosen in an older app', () => {
  const user = { ...target.user, reminderSchedule: null, diaryReminderTime: '22:30' };
  assert.deepEqual(dueReminders({ ...target, water: false, user }, at('20:31')), [
    { kind: 'diary', key: '2026-12-23 22:30' },
  ]);
});

test('only real push services are accepted as an address', () => {
  assert.equal(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc'), true);
  assert.equal(isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc'), true);
  assert.equal(isPushEndpoint('https://web.push.apple.com/abc'), true);
  assert.equal(isPushEndpoint('https://wns2-par02p.notify.windows.com/w/?token=abc'), true);
  assert.equal(isPushEndpoint('http://fcm.googleapis.com/fcm/send/abc'), false);
  assert.equal(isPushEndpoint('https://fcm.googleapis.com:8443/abc'), false);
  assert.equal(isPushEndpoint('https://fcm.googleapis.com.evil.test/abc'), false);
  assert.equal(isPushEndpoint('https://evilnotify.windows.com/abc'), false);
  assert.equal(isPushEndpoint('https://localhost/abc'), false);
  assert.equal(isPushEndpoint('nonsense'), false);
});

test('schemas: clock, interval, device id', () => {
  assert.equal(
    reminderScheduleSchema.safeParse({ waterFrom: '08:30', waterEvery: 90 }).success,
    true,
  );
  assert.equal(reminderScheduleSchema.safeParse({ waterFrom: '24:00' }).success, false);
  assert.equal(reminderScheduleSchema.safeParse({ waterEvery: 5 }).success, false);
  assert.equal(reminderScheduleSchema.safeParse({}).success, false);
  assert.equal(reminderDeviceSchema.safeParse({ water: true, push: null }).success, true);
  assert.equal(reminderDeviceSchema.safeParse({ userId: 'other' }).success, false);
  assert.equal(reminderDeviceParamsSchema.safeParse({ deviceId: '../x' }).success, false);
});

test('every language has its own reminder text', () => {
  for (const kind of ['water', 'diary'] as const) {
    const titles = APP_LOCALES.map((locale) => reminderPushCopy(kind, locale).title);
    assert.equal(new Set(titles).size, APP_LOCALES.length);
  }
});
