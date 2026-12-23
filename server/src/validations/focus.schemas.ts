import { z } from 'zod';

const deviceId = z
  .string()
  .regex(/^[A-Za-z0-9-]{8,64}$/)
  .optional();
const rev = z.number().int().min(0);

export const focusActionSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('start'),
      taskId: z.string().min(1).max(64),
      /** The device that gets the "part is over" notification. */
      deviceId,
    })
    .strict(),
  /** A timer for anything, without a task. */
  z
    .object({
      action: z.literal('startFree'),
      title: z.string().trim().min(1).max(120),
      minutes: z.number().int().min(1).max(600),
      /** Rests about every half an hour. */
      breaks: z.boolean(),
      deviceId,
    })
    .strict(),
  z
    .object({
      action: z.enum(['pause', 'resume', 'extend', 'done', 'next', 'stop', 'seen']),
      /** Revision the person saw; an outdated press changes nothing. */
      rev,
    })
    .strict(),
]);

export type FocusActionInput = z.infer<typeof focusActionSchema>;
