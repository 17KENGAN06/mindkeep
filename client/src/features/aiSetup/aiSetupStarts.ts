import { isoWeekday } from '@/features/aiSetup/aiSetupPlan';
import type { AiSetupPeriod } from '@/types/aiSetup';
import { shiftDateKey } from '@/utils/date';

export type AiSetupStart = {
  /** First day of the plan; '' = from today. */
  value: string;
  from: string;
  to: string;
};

const WEEKS_AHEAD = 8;
const MONTHS_AHEAD = 12;

/** What a plan can cover: from today, then the coming weeks (Monday to Sunday) or calendar months. */
export function aiSetupStarts(period: AiSetupPeriod, today: string): AiSetupStart[] {
  if (period === 'week') {
    const monday = shiftDateKey(today, 8 - isoWeekday(today));
    return [
      { value: '', from: today, to: shiftDateKey(today, 6) },
      ...Array.from({ length: WEEKS_AHEAD }, (_, index) => {
        const from = shiftDateKey(monday, index * 7);
        return { value: from, from, to: shiftDateKey(from, 6) };
      }),
    ];
  }
  const [year, month] = today.split('-').map(Number);
  const dayKey = (monthsAhead: number, day: number) =>
    new Date(Date.UTC(year!, month! - 1 + monthsAhead, day, 12)).toISOString().slice(0, 10);
  return [
    { value: '', from: today, to: shiftDateKey(today, 29) },
    ...Array.from({ length: MONTHS_AHEAD }, (_, index) => {
      const from = dayKey(index + 1, 1);
      return { value: from, from, to: dayKey(index + 2, 0) };
    }),
  ];
}
