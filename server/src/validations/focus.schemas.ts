import { z } from 'zod';

const rev = z.number().int().min(0);

export const focusActionSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('start'),
      taskId: z.string().min(1).max(64),
      /** The device that gets the "part is over" notification. */
      deviceId: z
        .string()
        .regex(/^[A-Za-z0-9-]{8,64}$/)
        .optional(),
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
