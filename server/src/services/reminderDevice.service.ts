import { prisma } from '@/config/prisma.js';
import { vapidDetails } from '@/config/webPush.js';
import type { AppLocale } from '@/services/emailCopy.js';
import { clockMinutes } from '@/services/reminderSlots.js';
import { AppError } from '@/utils/AppError.js';
import type {
  ReminderDeviceInput,
  ReminderScheduleInput,
} from '@/validations/reminderDevice.schemas.js';

/** A device not seen this long no longer counts as "reminders are on elsewhere". */
const FORGET_AFTER_MS = 60 * 24 * 60 * 60_000;
const SEEN_REFRESH_MS = 24 * 60 * 60_000;
const MAX_DEVICES = 20;

type Caller = { userId: string; deviceId: string; sessionId: string | null; locale: AppLocale };

export const DEFAULT_REMINDER_SCHEDULE = {
  diaryAt: '21:00',
  waterFrom: '09:00',
  waterTo: '21:00',
  waterEvery: 120,
};

const scheduleSelect = { diaryAt: true, waterFrom: true, waterTo: true, waterEvery: true } as const;

/** Apps up to 1.2.x keep the diary time on User (null = off there); it seeds the shared schedule. */
async function loadSchedule(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { diaryReminderTime: true, reminderSchedule: { select: scheduleSelect } },
  });
  const legacyTime = user?.diaryReminderTime ?? null;
  return {
    legacyTime,
    schedule: user?.reminderSchedule ?? {
      ...DEFAULT_REMINDER_SCHEDULE,
      ...(legacyTime ? { diaryAt: legacyTime } : {}),
    },
  };
}

export const reminderDeviceService = {
  /** The shared schedule, what is on for this device, and whether it is on somewhere else. */
  async get(caller: Caller) {
    const { userId, deviceId } = caller;
    const [{ schedule, legacyTime }, devices] = await Promise.all([
      loadSchedule(userId),
      prisma.reminderDevice.findMany({ where: { userId } }),
    ]);
    const own = devices.find((device) => device.deviceId === deviceId) ?? null;
    const now = Date.now();
    const others = devices.filter(
      (device) =>
        device.deviceId !== deviceId && now - device.updatedAt.getTime() < FORGET_AFTER_MS,
    );

    // A new sign-in or language on the same device; the push goes only to a signed-in browser.
    if (
      own &&
      (own.sessionId !== caller.sessionId ||
        own.locale !== caller.locale ||
        now - own.updatedAt.getTime() > SEEN_REFRESH_MS)
    ) {
      await prisma.reminderDevice.updateMany({
        where: { id: own.id, userId },
        data: { sessionId: caller.sessionId, locale: caller.locale },
      });
    }

    return {
      schedule,
      device: {
        known: own ? own.answered || own.water || own.diary : false,
        /** null = not asked in this browser yet. */
        back: own?.back ?? null,
        water: own?.water ?? false,
        diary: own?.diary ?? false,
        focus: own?.focus ?? false,
        push: Boolean(own?.pushEndpoint),
      },
      elsewhere: {
        water: others.some((device) => device.water),
        diary: legacyTime !== null || others.some((device) => device.diary),
      },
      pushKey: vapidDetails()?.publicKey ?? null,
    };
  },

  async updateDevice(caller: Caller, input: ReminderDeviceInput) {
    const { userId, deviceId } = caller;
    const { push, ...flags } = input;
    // Switching the task timer's signal or sending the push address says nothing about reminders.
    const answered =
      input.water !== undefined ||
      input.diary !== undefined ||
      input.back !== undefined ||
      (input.focus === undefined && push === undefined);
    const data = {
      ...flags,
      ...(answered ? { answered } : {}),
      sessionId: caller.sessionId,
      locale: caller.locale,
      ...(push === undefined
        ? {}
        : {
            pushEndpoint: push?.endpoint ?? null,
            pushP256dh: push?.p256dh ?? null,
            pushAuth: push?.auth ?? null,
          }),
    };
    await prisma.$transaction(async (tx) => {
      // One browser, one address: it moves to the account signed in now.
      if (push) {
        await tx.reminderDevice.updateMany({
          where: { pushEndpoint: push.endpoint, NOT: { userId, deviceId } },
          data: { pushEndpoint: null, pushP256dh: null, pushAuth: null },
        });
      }
      await tx.reminderDevice.upsert({
        where: { userId_deviceId: { userId, deviceId } },
        create: { userId, deviceId, ...data, answered },
        update: data,
      });
      const extra = await tx.reminderDevice.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        skip: MAX_DEVICES,
        select: { id: true },
      });
      if (extra.length > 0) {
        await tx.reminderDevice.deleteMany({
          where: { userId, id: { in: extra.map((device) => device.id) } },
        });
      }
    });
    return this.get(caller);
  },

  async updateSchedule(caller: Caller, input: ReminderScheduleInput) {
    const { userId } = caller;
    const { schedule, legacyTime } = await loadSchedule(userId);
    const next = { ...schedule, ...input };
    if (clockMinutes(next.waterTo) <= clockMinutes(next.waterFrom)) {
      throw new AppError('The end of the day must be after its start', {
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
    }
    await prisma.reminderSchedule.upsert({
      where: { userId },
      create: { userId, ...next },
      update: input,
    });
    // Older apps read the time from the account: move it there too, but never switch it on.
    if (input.diaryAt && legacyTime !== null && legacyTime !== input.diaryAt) {
      await prisma.user.update({
        where: { id: userId },
        data: { diaryReminderTime: input.diaryAt },
      });
    }
    return this.get(caller);
  },
};
