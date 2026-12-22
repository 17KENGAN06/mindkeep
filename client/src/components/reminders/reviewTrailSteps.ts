import type { AppLanguage } from '@/i18n';
import type { MaterialReminder, ReminderIntervalType, ReminderStatus } from '@/types/material';

export type TrailStep = {
  days: number;
  /** `passed`: behind us, but the list does not say whether it was done or skipped. */
  state: 'done' | 'passed' | 'skipped' | 'current' | 'overdue' | 'next';
  date?: string;
  status?: ReminderStatus;
};

const DAYS: Record<ReminderIntervalType, number> = {
  THREE_DAYS: 3,
  SEVEN_DAYS: 7,
  THIRTY_DAYS: 30,
};

/** From one review alone (lists do not carry the material's other reviews). */
export function stepsFromReview(sequenceNumber: number, overdue = false): TrailStep[] {
  return Object.values(DAYS).map((days, index) => {
    const position = index + 1;
    if (position < sequenceNumber) return { days, state: 'passed' };
    if (position > sequenceNumber) return { days, state: 'next' };
    return { days, state: overdue ? 'overdue' : 'current' };
  });
}

/** From all reviews of a material: each with its own result; the first open one is current. */
export function stepsFromReminders(reminders: MaterialReminder[]): TrailStep[] {
  const sorted = [...reminders].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const open = sorted.find((item) => item.status === 'PENDING' || item.status === 'OVERDUE');
  return sorted.map((item) => ({
    days: DAYS[item.intervalType],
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

/** "3 days" in the app language. */
export function formatDays(days: number, language: AppLanguage): string {
  return new Intl.NumberFormat(language, {
    style: 'unit',
    unit: 'day',
    unitDisplay: 'long',
  }).format(days);
}
