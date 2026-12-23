import { formatInTimeZone } from 'date-fns-tz';
import { sendNotification, WebPushError } from 'web-push';
import { ALL_APP_MODULES, normalizeAppModules } from '@/config/appModules.js';
import { env } from '@/config/env.js';
import { logger } from '@/config/logger.js';
import { prisma } from '@/config/prisma.js';
import { vapidDetails, type VapidDetails } from '@/config/webPush.js';
import { resolveAppLocale } from '@/services/emailCopy.js';
import { DEFAULT_REMINDER_SCHEDULE } from '@/services/reminderDevice.service.js';
import { reminderPushCopy } from '@/services/reminderPushCopy.js';
import { currentWaterSlot, isFresh, WATER_QUIET_MS } from '@/services/reminderSlots.js';
import { findActiveAuthSession } from '@/services/session.service.js';
import { todayKeyInTimeZone } from '@/utils/timezone.js';

/** Minutes after its time a reminder may still go out (restart, slow tick). */
const LATE_MINUTES = 10;
const BATCH = 20;

type Kind = 'water' | 'diary';

type Target = {
  id: string;
  sessionId: string | null;
  locale: string;
  water: boolean;
  diary: boolean;
  lastWaterKey: string | null;
  lastDiaryKey: string | null;
  pushEndpoint: string | null;
  pushP256dh: string | null;
  pushAuth: string | null;
  user: {
    id: string;
    timezone: string;
    enabledModules: string[];
    diaryReminderTime: string | null;
    reminderSchedule: typeof DEFAULT_REMINDER_SCHEDULE | null;
  };
};

/** Which reminders this device is due for right now, before looking at the day's records. */
export function dueReminders(
  target: Pick<Target, 'water' | 'diary' | 'lastWaterKey' | 'lastDiaryKey' | 'user'>,
  now: Date,
): { kind: Kind; key: string }[] {
  const { user } = target;
  const timeZone = user.timezone || 'Europe/Helsinki';
  const clock = formatInTimeZone(now, timeZone, 'HH:mm');
  const today = todayKeyInTimeZone(timeZone, now);
  const schedule = user.reminderSchedule ?? DEFAULT_REMINDER_SCHEDULE;
  const diaryAt = user.reminderSchedule?.diaryAt ?? user.diaryReminderTime ?? schedule.diaryAt;
  const stored = normalizeAppModules(user.enabledModules);
  const modules = stored.length > 0 ? stored : ALL_APP_MODULES;

  const due: { kind: Kind; key: string }[] = [];
  if (target.water && modules.includes('nutrition')) {
    const slot = currentWaterSlot(schedule, clock);
    const key = `${today} ${slot}`;
    if (slot && isFresh(slot, clock, LATE_MINUTES) && target.lastWaterKey !== key) {
      due.push({ kind: 'water', key });
    }
  }
  if (target.diary && modules.includes('notes')) {
    // One a day, also when the time is moved after it went out.
    const sentToday = target.lastDiaryKey?.startsWith(today) ?? false;
    if (!sentToday && isFresh(diaryAt, clock, LATE_MINUTES)) {
      due.push({ kind: 'diary', key: `${today} ${diaryAt}` });
    }
  }
  return due;
}

/** The day already has what the reminder asks for. */
async function isDone(kind: Kind, userId: string, dateKey: string, now: Date): Promise<boolean> {
  const where = { userId_date: { userId, date: new Date(`${dateKey}T12:00:00.000Z`) } };
  if (kind === 'water') {
    const [day, settings] = await Promise.all([
      prisma.waterDay.findUnique({ where, select: { glasses: true, updatedAt: true } }),
      prisma.nutritionSettings.findUnique({ where: { userId }, select: { waterGoal: true } }),
    ]);
    if (!day) return false;
    return (
      day.glasses >= (settings?.waterGoal ?? 8) ||
      (day.glasses > 0 && now.getTime() - day.updatedAt.getTime() < WATER_QUIET_MS)
    );
  }
  const day = await prisma.diaryDay.findUnique({
    where,
    select: { mood: true, text: true, wins: true, blockers: true },
  });
  if (!day) return false;
  return day.mood !== null || [day.text, day.wins, day.blockers].some((text) => text.trim() !== '');
}

/** Marks the reminder as sent; false when another server instance was first. */
async function claim(id: string, kind: Kind, key: string): Promise<boolean> {
  const { count } =
    kind === 'water'
      ? await prisma.reminderDevice.updateMany({
          where: { id, OR: [{ lastWaterKey: null }, { lastWaterKey: { not: key } }] },
          data: { lastWaterKey: key },
        })
      : await prisma.reminderDevice.updateMany({
          where: { id, OR: [{ lastDiaryKey: null }, { lastDiaryKey: { not: key } }] },
          data: { lastDiaryKey: key },
        });
  return count > 0;
}

type PushDevice = Pick<Target, 'id' | 'pushEndpoint' | 'pushP256dh' | 'pushAuth'>;

/** Sends one notification to a browser and forgets an address that is no longer valid. */
export async function deliverPush(
  device: PushDevice,
  payload: { title: string; body: string; kind: string; tag: string },
  ttlSeconds: number,
  vapid: VapidDetails,
): Promise<boolean> {
  const { pushEndpoint, pushP256dh, pushAuth } = device;
  if (!pushEndpoint || !pushP256dh || !pushAuth) return false;
  try {
    await sendNotification(
      { endpoint: pushEndpoint, keys: { p256dh: pushP256dh, auth: pushAuth } },
      JSON.stringify(payload),
      { vapidDetails: vapid, TTL: ttlSeconds, timeout: 10_000 },
    );
    return true;
  } catch (error) {
    const status = error instanceof WebPushError ? error.statusCode : null;
    if (status === 404 || status === 410) {
      // The browser dropped the address (permission taken back, data cleared).
      await prisma.reminderDevice.updateMany({
        where: { id: device.id, pushEndpoint },
        data: { pushEndpoint: null, pushP256dh: null, pushAuth: null },
      });
    } else {
      logger.warn('Push was not delivered', { kind: payload.kind, status });
    }
    return false;
  }
}

function send(target: Target, kind: Kind, key: string, vapid: VapidDetails): Promise<boolean> {
  const payload = {
    ...reminderPushCopy(kind, resolveAppLocale(target.locale)),
    kind,
    tag: `mindkeep-${kind}-${key.slice(0, 10)}`,
  };
  return deliverPush(target, payload, kind === 'water' ? 20 * 60 : 2 * 60 * 60, vapid);
}

/** Runs every minute: water and diary reminders for browsers, also with the site closed. */
export async function runPushReminderJob(now: Date = new Date()): Promise<{ sent: number }> {
  const vapid = vapidDetails();
  if (!vapid || env.MAINTENANCE_MODE) return { sent: 0 };

  const targets: Target[] = await prisma.reminderDevice.findMany({
    where: {
      pushEndpoint: { not: null },
      sessionId: { not: null },
      OR: [{ water: true }, { diary: true }],
    },
    select: {
      id: true,
      sessionId: true,
      locale: true,
      water: true,
      diary: true,
      lastWaterKey: true,
      lastDiaryKey: true,
      pushEndpoint: true,
      pushP256dh: true,
      pushAuth: true,
      user: {
        select: {
          id: true,
          timezone: true,
          enabledModules: true,
          diaryReminderTime: true,
          reminderSchedule: {
            select: { diaryAt: true, waterFrom: true, waterTo: true, waterEvery: true },
          },
        },
      },
    },
  });

  const jobs = targets.flatMap((target) => {
    try {
      return dueReminders(target, now).map((due) => ({ target, ...due }));
    } catch (error) {
      // An unknown time zone must not stop the others.
      logger.warn('Push reminder skipped', { reason: String(error) });
      return [];
    }
  });

  let sent = 0;
  for (let start = 0; start < jobs.length; start += BATCH) {
    const results = await Promise.allSettled(
      jobs.slice(start, start + BATCH).map(async ({ target, kind, key }) => {
        // Signed out there: nothing may come to that browser any more.
        if (!target.sessionId || !(await findActiveAuthSession(target.sessionId, target.user.id))) {
          return false;
        }
        if (await isDone(kind, target.user.id, key.slice(0, 10), now)) return false;
        return (await claim(target.id, kind, key)) && (await send(target, kind, key, vapid));
      }),
    );
    for (const result of results) {
      if (result.status === 'fulfilled') sent += result.value ? 1 : 0;
      else logger.error('Push reminder failed', result.reason);
    }
  }
  if (sent > 0) logger.info('Push reminders sent', { sent });
  return { sent };
}
