import type { AppLanguage } from '../../i18n';
import type { MaterialReminder, ReminderIntervalType, ReminderStatus } from '../../types/material';

/** Same as the site's reviewTrailSteps. */
export type TrailStep = {
  interval: ReminderIntervalType;
  days: number;
  /** `passed`: behind us, but the list does not say whether it was done or skipped. */
  state: 'done' | 'passed' | 'skipped' | 'current' | 'overdue' | 'next';
  date?: string;
  status?: ReminderStatus;
};

const INTERVALS: { interval: ReminderIntervalType; days: number }[] = [
  { interval: 'THREE_DAYS', days: 3 },
  { interval: 'SEVEN_DAYS', days: 7 },
  { interval: 'THIRTY_DAYS', days: 30 },
];
const daysOf = (interval: ReminderIntervalType) =>
  INTERVALS.find((item) => item.interval === interval)?.days ?? 0;

/** From one review alone (lists do not carry the material's other reviews). */
export function stepsFromReview(sequenceNumber: number, overdue = false): TrailStep[] {
  return INTERVALS.map((item, index) => {
    const position = index + 1;
    if (position < sequenceNumber) return { ...item, state: 'passed' };
    if (position > sequenceNumber) return { ...item, state: 'next' };
    return { ...item, state: overdue ? 'overdue' : 'current' };
  });
}

/** From all reviews of a material: each with its own result; the first open one is current. */
export function stepsFromReminders(reminders: MaterialReminder[]): TrailStep[] {
  const sorted = [...reminders].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const open = sorted.find((item) => item.status === 'PENDING' || item.status === 'OVERDUE');
  return sorted.map((item) => ({
    interval: item.intervalType,
    days: daysOf(item.intervalType),
    date: item.scheduledAt,
    status: item.status,
    state:
      item.status === 'COMPLETED'
        ? 'done'
        : item.status === 'SKIPPED'
          ? 'skipped'
          : item.status === 'OVERDUE'
            ? 'overdue'
            : item === open
              ? 'current'
              : 'next',
  }));
}

/** "3 days" in the app language; null where the phone's Intl has no units (older Android). */
export function formatDays(days: number, language: AppLanguage): string | null {
  try {
    return new Intl.NumberFormat(language, { style: 'unit', unit: 'day', unitDisplay: 'long' }).format(days);
  } catch {
    return null;
  }
}
