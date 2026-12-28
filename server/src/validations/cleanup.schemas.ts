import { z } from 'zod';

/** Longest period one cleaning may cover: a leap year. */
export const CLEANUP_MAX_DAYS = 366;

/** `food` = logged dishes and water; `menu` = the whole AI menu, there is only one. */
export const CLEANUP_SECTIONS = [
  'tasks',
  'tasksDone',
  'food',
  'menu',
  'finance',
  'diary',
] as const;

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((key) => {
    const day = new Date(`${key}T12:00:00Z`);
    return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === key;
  }, 'Invalid date');

const period = { from: dateOnly, to: dateOnly };

function validPeriod({ from, to }: { from: string; to: string }): boolean {
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  return days >= 1 && days <= CLEANUP_MAX_DAYS;
}
const periodMessage = { message: 'Invalid period', path: ['to'] };

export const cleanupPeriodSchema = z.object(period).refine(validPeriod, periodMessage);

export const cleanupSchema = z
  .object({
    ...period,
    sections: z.array(z.enum(CLEANUP_SECTIONS)).max(CLEANUP_SECTIONS.length).default([]),
    /** Habits have no dates: the ones to stop are named. */
    habitIds: z.array(z.string().min(1).max(64)).max(100).default([]),
  })
  .refine(validPeriod, periodMessage)
  .refine((input) => input.sections.length > 0 || input.habitIds.length > 0, {
    message: 'Pick something to clear',
    path: ['sections'],
  });

export const cleanupIdParamsSchema = z.object({ id: z.string().min(1).max(64) });

export type CleanupSection = (typeof CLEANUP_SECTIONS)[number];
export type CleanupPeriod = z.infer<typeof cleanupPeriodSchema>;
export type CleanupInput = z.infer<typeof cleanupSchema>;
