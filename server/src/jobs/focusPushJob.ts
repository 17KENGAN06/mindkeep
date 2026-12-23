import { env } from '@/config/env.js';
import { logger } from '@/config/logger.js';
import { prisma } from '@/config/prisma.js';
import { vapidDetails } from '@/config/webPush.js';
import { deliverPush } from '@/jobs/pushReminderJob.js';
import { resolveAppLocale } from '@/services/emailCopy.js';
import { focusPushCopy } from '@/services/focusPushCopy.js';
import { focusService } from '@/services/focus.service.js';
import { findActiveAuthSession } from '@/services/session.service.js';

/** An open page notices the end by itself; the server steps in a little later, for a closed one. */
const PAGE_FIRST_MS = 4000;
const TOO_LATE_MS = 10 * 60_000;

/** Every few seconds: parts and rests that ended while the site was closed. */
export async function runFocusPushJob(now: Date = new Date()): Promise<{ sent: number }> {
  const vapid = vapidDetails();
  if (!vapid || env.MAINTENANCE_MODE) return { sent: 0 };
  const ended = await prisma.taskFocus.findMany({
    where: { signalled: false, endsAt: { lte: new Date(now.getTime() - PAGE_FIRST_MS) } },
    select: { userId: true },
    take: 200,
  });

  let sent = 0;
  for (const { userId } of ended) {
    try {
      const signal = await focusService.signal(userId, now);
      if (!signal?.deviceId || now.getTime() - signal.endedAt.getTime() > TOO_LATE_MS) continue;
      const device = await prisma.reminderDevice.findUnique({
        where: { userId_deviceId: { userId, deviceId: signal.deviceId } },
      });
      if (!device?.focus || !device.sessionId) continue;
      if (!(await findActiveAuthSession(device.sessionId, userId))) continue;
      const payload = {
        ...focusPushCopy(signal.kind, resolveAppLocale(device.locale), signal.title),
        kind: 'focus',
        tag: 'mindkeep-focus',
      };
      if (await deliverPush(device, payload, 5 * 60, vapid)) sent += 1;
    } catch (error) {
      // The person pressed a button at the same moment: their action wins.
      if (!focusService.isStale(error)) logger.error('Focus signal failed', error);
    }
  }
  return { sent };
}
