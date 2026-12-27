import { z } from 'zod';
import { isPushEndpoint } from '@/config/webPush.js';

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM');

export const WATER_EVERY_MINUTES = [60, 90, 120, 180, 240] as const;

export const reminderDeviceParamsSchema = z.object({
  deviceId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/, 'Invalid device id'),
});

export const reminderScheduleSchema = z
  .object({
    diaryAt: clock.optional(),
    waterFrom: clock.optional(),
    waterTo: clock.optional(),
    waterEvery: z
      .number()
      .int()
      .refine((value) => (WATER_EVERY_MINUTES as readonly number[]).includes(value), {
        message: 'Unsupported interval',
      })
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'At least one field is required' });

export const reminderDeviceSchema = z
  .object({
    kind: z.enum(['web', 'ios', 'android']).optional(),
    water: z.boolean().optional(),
    diary: z.boolean().optional(),
    /** Call back after some days without a visit. */
    back: z.boolean().optional(),
    /** Task timer: a part or a rest is over. */
    focus: z.boolean().optional(),
    /** Browser push address; null = the browser no longer has one. */
    push: z
      .object({
        endpoint: z.string().max(1000).refine(isPushEndpoint, 'Unknown push service'),
        p256dh: z.string().regex(/^[A-Za-z0-9_-]{80,100}$/),
        auth: z.string().regex(/^[A-Za-z0-9_-]{16,40}$/),
      })
      .strict()
      .nullable()
      .optional(),
  })
  .strict();

export type ReminderScheduleInput = z.infer<typeof reminderScheduleSchema>;
export type ReminderDeviceInput = z.infer<typeof reminderDeviceSchema>;
