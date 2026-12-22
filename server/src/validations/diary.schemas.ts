import { z } from 'zod';

export const DIARY_MAX_TEXT = 20000;
export const DIARY_MAX_SHORT = 2000;
export const DIARY_MAX_TAGS = 12;
export const DIARY_MAX_TAG_LENGTH = 30;
/** Longest span one range request may ask for (a year heatmap fits). */
export const DIARY_MAX_RANGE_DAYS = 400;

function isRealDate(value: string): boolean {
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y!, m! - 1, d!));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m! - 1 && date.getUTCDate() === d;
}

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine(isRealDate, 'Invalid date');

const scale = (max: number) => z.number().int().min(1).max(max).nullable().optional();

const tags = z
  .array(z.string().trim().min(1).max(DIARY_MAX_TAG_LENGTH))
  .max(DIARY_MAX_TAGS)
  .transform((values) => {
    const seen = new Set<string>();
    return values.filter((value) => {
      const key = value.toLocaleLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  })
  .optional();

export const diaryDateParamsSchema = z.object({ date: dateOnly });

export const upsertDiaryDaySchema = z
  .object({
    mood: scale(5),
    energy: scale(5),
    load: scale(4),
    sleepHours: z.number().min(0).max(24).nullable().optional(),
    tags,
    text: z.string().max(DIARY_MAX_TEXT).optional(),
    wins: z.string().max(DIARY_MAX_SHORT).optional(),
    blockers: z.string().max(DIARY_MAX_SHORT).optional(),
    tomorrow: z.string().max(DIARY_MAX_SHORT).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'At least one field is required' })
  .transform((data) => ({
    ...data,
    sleepHours:
      data.sleepHours == null ? data.sleepHours : Math.round(data.sleepHours * 2) / 2,
  }));

export const diaryRangeQuerySchema = z
  .object({ from: dateOnly, to: dateOnly })
  .refine((value) => value.from <= value.to, { message: 'from must not be after to', path: ['to'] })
  .refine(
    (value) => {
      const span = (Date.parse(value.to) - Date.parse(value.from)) / 86_400_000;
      return span < DIARY_MAX_RANGE_DAYS;
    },
    { message: `Range is limited to ${DIARY_MAX_RANGE_DAYS} days`, path: ['to'] },
  );

/** Evening reminder: a time in the account zone, or null to switch it off. */
export const diaryReminderSchema = z
  .object({
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM')
      .nullable(),
  })
  .strict();

export const diaryInsightsQuerySchema = z.object({ date: dateOnly.optional() });

export type DiaryInsightsQuery = z.infer<typeof diaryInsightsQuerySchema>;
export type DiaryReminderInput = z.infer<typeof diaryReminderSchema>;
export type UpsertDiaryDayInput = z.infer<typeof upsertDiaryDaySchema>;
export type DiaryRangeQuery = z.infer<typeof diaryRangeQuerySchema>;
