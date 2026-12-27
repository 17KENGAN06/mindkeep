import { isFresh } from '@/services/reminderSlots.js';
import { todayKeyInTimeZone } from '@/utils/timezone.js';

/** Days without a visit after which MindKeep calls once; after the last one it stays silent. */
export const COME_BACK_DAYS = [1, 3, 7, 14, 30] as const;
export type ComeBackDay = (typeof COME_BACK_DAYS)[number];
/** Midday on the account clock: nobody is woken up. */
export const COME_BACK_AT = '12:00';

const DAY_MS = 24 * 60 * 60_000;
const dayNumber = (key: string) => Math.round(Date.parse(`${key}T12:00:00.000Z`) / DAY_MS);

/** The come-back day that is due now, or null. Any visit starts the count again. */
export function dueComeBack(
  input: { lastSeenAt: Date | null; timeZone: string; clock: string; lateMinutes: number },
  now: Date,
): ComeBackDay | null {
  if (!input.lastSeenAt || !isFresh(COME_BACK_AT, input.clock, input.lateMinutes)) return null;
  const away =
    dayNumber(todayKeyInTimeZone(input.timeZone, now)) -
    dayNumber(todayKeyInTimeZone(input.timeZone, input.lastSeenAt));
  return COME_BACK_DAYS.find((day) => day === away) ?? null;
}
