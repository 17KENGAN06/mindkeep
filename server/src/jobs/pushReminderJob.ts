import { formatInTimeZone } from 'date-fns-tz';
import { sendNotification, WebPushError } from 'web-push';
import { ALL_APP_MODULES, normalizeAppModules } from '@/config/appModules.js';
import { env } from '@/config/env.js';
import { logger } from '@/config/logger.js';
import { prisma } from '@/config/prisma.js';
import { vapidDetails, type VapidDetails } from '@/config/webPush.js';
import { COME_BACK_AT, dueComeBack, type ComeBackDay } from '@/services/comeBack.js';
import { resolveAppLocale } from '@/services/emailCopy.js';
import { DEFAULT_REMINDER_SCHEDULE } from '@/services/reminderDevice.service.js';
import { comeBackCopy, reminderPushCopy } from '@/services/reminderPushCopy.js';
import { currentWaterSlot, isFresh, WATER_QUIET_MS } from '@/services/reminderSlots.js';
import { findActiveAuthSession, wasNotSignedOut } from '@/services/session.service.js';
import { todayKeyInTimeZone } from '@/utils/timezone.js';

/** Minutes after its time a reminder may still go out (restart, slow tick). */
const LATE_MINUTES = 10;
const BATCH = 20;

type DailyKind = 'water' | 'diary';
type Due = { kind: DailyKind; key: string } | { kind: 'back'; key: string; day: ComeBackDay };

type Target = {
  id: string;
  sessionId: string | null;
  locale: string;
  water: boolean;
  diary: boolean;
  back: boolean | null;
  lastWaterKey: string | null;
  lastDiaryKey: string | null;
  lastBackKey: string | null;
  pushEndpoint: string | null;
  pushP256dh: string | null;
  pushAuth: string | null;
  user: {
    id: string;
    timezone: string;
    enabledModules: string[];
    diaryReminderTime: string | null;
    lastSeenAt: Date | null;
    reminderSchedule: typeof DEFAULT_REMINDER_SCHEDULE | null;
  };
};

/** Which reminders this device is due for right now, before looking at the day's records. */
export function dueReminders(
  target: Pick<
    Target,
    'water' | 'diary' | 'back' | 'lastWaterKey' | 'lastDiaryKey' | 'lastBackKey' | 'user'
  >,
  now: Date,
): Due[] {
  const { user } = target;
  const timeZone = user.timezone || 'Europe/Helsinki';
  const clock = formatInTimeZone(now, timeZone, 'HH:mm');
  const today = todayKeyInTimeZone(timeZone, now);
  const schedule = user.reminderSchedule ?? DEFAULT_REMINDER_SCHEDULE;
  const diaryAt = user.reminderSchedule?.diaryAt ?? user.diaryReminderTime ?? schedule.diaryAt;
  const modules = modulesOf(user);

  const due: Due[] = [];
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
  if (target.back && !target.lastBackKey?.startsWith(today)) {
    const day = dueComeBack(
      { lastSeenAt: user.lastSeenAt, timeZone, clock, lateMinutes: LATE_MINUTES },
      now,
    );
    if (day) due.push({ kind: 'back', key: `${today} ${COME_BACK_AT}`, day });
  }
  return due;
}

function modulesOf(user: Pick<Target['user'], 'enabledModules'>) {
  const stored = normalizeAppModules(user.enabledModules);
  return stored.length > 0 ? stored : ALL_APP_MODULES;
}

/** Water or the diary already reminds on this device every day. */
export function remindsDaily(target: Pick<Target, 'water' | 'diary' | 'user'>): boolean {
  const modules = modulesOf(target.user);
  return (
    (target.water && modules.includes('nutrition')) || (target.diary && modules.includes('notes'))
  );
}

/**
 * May this reminder go to this browser? After signing out nothing comes any more. A sign-in lives
 * for a week, so a person who is away longer is signed out by time alone: the daily reminders end
 * there and the come-back one, which says nothing personal, takes over. Never both on one day.
 */
async function mayRemind(target: Target, kind: Due['kind']): Promise<boolean> {
  const { sessionId, user } = target;
  if (!sessionId) return false;
  const signedIn = Boolean(await findActiveAuthSession(sessionId, user.id));
  if (kind !== 'back') return signedIn;
  return signedIn ? !remindsDaily(target) : wasNotSignedOut(sessionId, user.id);
}

/** The day already has what the reminder asks for. */
async function isDone(
  kind: DailyKind,
  userId: string,
  dateKey: string,
  now: Date,
): Promise<boolean> {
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
async function claim(id: string, kind: Due['kind'], key: string): Promise<boolean> {
  if (kind === 'back') {
    const { count } = await prisma.reminderDevice.updateMany({
      where: { id, OR: [{ lastBackKey: null }, { lastBackKey: { not: key } }] },
      data: { lastBackKey: key },
    });
    return count > 0;
  }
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

const TTL_SECONDS = { water: 20 * 60, diary: 2 * 60 * 60, back: 8 * 60 * 60 };

function send(target: Target, due: Due, vapid: VapidDetails): Promise<boolean> {
  const { kind, key } = due;
  const locale = resolveAppLocale(target.locale);
  const payload = {
    ...(due.kind === 'back'
      ? comeBackCopy(due.day, locale)
      : reminderPushCopy(due.kind, locale, key)),
    kind,
    tag: `mindkeep-${kind}-${key.slice(0, 10)}`,
  };
  return deliverPush(target, payload, TTL_SECONDS[kind], vapid);
}

/** Runs every minute: water, diary and come-back reminders for browsers, also with the site closed. */
export async function runPushReminderJob(now: Date = new Date()): Promise<{ sent: number }> {
  const vapid = vapidDetails();
  if (!vapid || env.MAINTENANCE_MODE) return { sent: 0 };

  const targets: Target[] = await prisma.reminderDevice.findMany({
    where: {
      pushEndpoint: { not: null },
      sessionId: { not: null },
      OR: [{ water: true }, { diary: true }, { back: true }],
    },
    select: {
      id: true,
      sessionId: true,
      locale: true,
      water: true,
      diary: true,
      back: true,
      lastWaterKey: true,
      lastDiaryKey: true,
      lastBackKey: true,
      pushEndpoint: true,
      pushP256dh: true,
      pushAuth: true,
      user: {
        select: {
          id: true,
          timezone: true,
          enabledModules: true,
          diaryReminderTime: true,
          lastSeenAt: true,
          reminderSchedule: {
            select: { diaryAt: true, waterFrom: true, waterTo: true, waterEvery: true },
          },
        },
      },
    },
  });

  const jobs = targets.flatMap((target) => {
    try {
      return dueReminders(target, now).map((due) => ({ target, due }));
    } catch (error) {
      // An unknown time zone must not stop the others.
      logger.warn('Push reminder skipped', { reason: String(error) });
      return [];
    }
  });

  let sent = 0;
  for (let start = 0; start < jobs.length; start += BATCH) {
    const results = await Promise.allSettled(
      jobs.slice(start, start + BATCH).map(async ({ target, due }) => {
        const { kind, key } = due;
        if (!(await mayRemind(target, kind))) return false;
        if (kind !== 'back' && (await isDone(kind, target.user.id, key.slice(0, 10), now))) {
          return false;
        }
        return (await claim(target.id, kind, key)) && (await send(target, due, vapid));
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
