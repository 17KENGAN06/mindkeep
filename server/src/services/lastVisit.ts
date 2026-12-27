import { logger } from '@/config/logger.js';
import { prisma } from '@/config/prisma.js';

/** One write per person in this time, however many requests a page makes. */
const VISIT_STEP_MS = 15 * 60_000;

export function visitIsNew(lastSeenAt: Date | null, now: Date): boolean {
  return !lastSeenAt || now.getTime() - lastSeenAt.getTime() >= VISIT_STEP_MS;
}

/** Remembers when the account was last open (site or app); the request does not wait for it. */
export function markVisit(
  user: { id: string; updatedAt: Date; lastSeenAt: Date | null },
  now: Date = new Date(),
): void {
  if (!visitIsNew(user.lastSeenAt, now)) return;
  prisma.user
    .updateMany({
      where: { id: user.id },
      // Opening the app is not a change of the account.
      data: { lastSeenAt: now, updatedAt: user.updatedAt },
    })
    .catch((error: unknown) => logger.warn('Visit was not saved', { reason: String(error) }));
}
