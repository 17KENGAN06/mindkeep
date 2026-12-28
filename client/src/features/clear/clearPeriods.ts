import { isoWeekday } from '@/features/aiSetup/aiSetupPlan';
import type { ClearPeriod } from '@/types/clear';
import { shiftDateKey } from '@/utils/date';

export type ClearMode = 'week' | 'month' | 'custom';

/** The server's own limit: a leap year. */
export const CLEAR_MAX_DAYS = 366;

export function monthPeriod(dateKey: string, shift = 0): ClearPeriod {
  const [year, month] = dateKey.split('-').map(Number);
  const day = (monthIndex: number, date: number) =>
    new Date(Date.UTC(year!, monthIndex, date, 12)).toISOString().slice(0, 10);
  return { from: day(month! - 1 + shift, 1), to: day(month! + shift, 0) };
}

export function weekPeriod(dateKey: string, shift = 0): ClearPeriod {
  const from = shiftDateKey(dateKey, 1 - isoWeekday(dateKey) + shift * 7);
  return { from, to: shiftDateKey(from, 6) };
}

/** Whole weeks or calendar months around today; `shown` is always one of them. */
export function clearPeriods(
  mode: 'week' | 'month',
  today: string,
  shown: ClearPeriod,
): ClearPeriod[] {
  const make = mode === 'week' ? weekPeriod : monthPeriod;
  const [back, ahead] = mode === 'week' ? [4, 8] : [6, 12];
  const list = Array.from({ length: back + ahead + 1 }, (_, index) => make(today, index - back));
  if (!list.some(({ from }) => from === shown.from)) list.push(shown);
  return list.sort((a, b) => a.from.localeCompare(b.from));
}

export function validPeriod({ from, to }: ClearPeriod): boolean {
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  return days >= 1 && days <= CLEAR_MAX_DAYS;
}
