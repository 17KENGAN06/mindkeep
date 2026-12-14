import { AppError } from '@/utils/AppError.js';

export const FREE_LIMITS = {
  materials: 100,
  reviewCategories: 10,
  habits: 7,
  notes: 100,
  tasksPerMonth: 300,
  financeOperationsPerMonth: 150,
  financeCategories: 15,
  mealHistoryDays: 30,
  weightHistoryDays: 90,
  sessions: 3,
} as const;

/**
 * The old automatic Plus trial: accounts made from 2026-11-29 until migration
 * 20261207120000_drop_auto_trial_default got 14 days of Plus through a database default on
 * User.trialEndsAt. New accounts get null; trials already running end on their own date.
 */
export const TRIAL_DAYS = 14;

/** Free days at the start of a yearly Stripe subscription, once per customer (card required). */
export const PAID_TRIAL_DAYS = 7;

/** The old automatic Plus trial is still running for this account. */
export function trialActive(trialEndsAt: Date | null | undefined, now: number = Date.now()): boolean {
  return Boolean(trialEndsAt && trialEndsAt.getTime() > now);
}

export type PlanFeature =
  | 'materials'
  | 'reviewCategories'
  | 'habits'
  | 'notes'
  | 'tasks'
  | 'financeOperations'
  | 'financeCategories'
  | 'meals'
  | 'sessions';

export type PlanLimitDetails = {
  feature: PlanFeature;
  used: number;
  limit: number;
};

export function throwPlanLimit(feature: PlanFeature, used: number, limit: number): never {
  throw new AppError('Plan limit reached', {
    statusCode: 403,
    code: 'PLAN_LIMIT',
    details: { feature, used, limit } satisfies PlanLimitDetails,
  });
}

export function utcMonthRangeFromDateKey(dateKey: string): { from: Date; to: Date } {
  const [yearText, monthText] = dateKey.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  return {
    from: new Date(Date.UTC(year, month - 1, 1, 0, 0, 0)),
    to: new Date(Date.UTC(year, month, 1, 0, 0, 0)),
  };
}

export function dateKeyFromInput(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value.slice(0, 10);
  return parsed.toISOString().slice(0, 10);
}

export function shiftDateKey(dateKey: string, days: number): string {
  const [yearText, monthText, dayText] = dateKey.split('-');
  const next = new Date(Date.UTC(Number(yearText), Number(monthText) - 1, Number(dayText) + days, 12, 0, 0));
  return next.toISOString().slice(0, 10);
}

export function parseDateKeyUtc(dateKey: string): Date {
  const [yearText, monthText, dayText] = dateKey.split('-');
  return new Date(Date.UTC(Number(yearText), Number(monthText) - 1, Number(dayText), 12, 0, 0));
}
