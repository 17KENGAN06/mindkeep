import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { getEntitlement } from '@/services/entitlements.service.js';

/** AI steps for a task, a day per signed-in user (apart from AI setup's own tries). */
export const TASK_STEPS_DAILY_FREE = 3;
export const TASK_STEPS_DAILY_PAID = 30;

export const taskStepsRateLimit = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: async (req) => {
    if (!req.user) return TASK_STEPS_DAILY_FREE;
    const entitlement = await getEntitlement(req.user.id);
    return entitlement.pro ? TASK_STEPS_DAILY_PAID : TASK_STEPS_DAILY_FREE;
  },
  // A failed answer (AI down, unclear task) does not use up the day's tries.
  skipFailedRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? 'anonymous'),
  message: {
    error: {
      code: 'TASK_STEPS_DAILY_LIMIT',
      message: 'You have used today’s AI steps. Please try again tomorrow.',
    },
  },
});
