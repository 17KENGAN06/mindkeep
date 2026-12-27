import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { getEntitlement } from '@/services/entitlements.service.js';

/** AI setup drafts a day per signed-in user: Free gets a couple, Plus and Pro more. */
export const AI_SETUP_DAILY_FREE = 2;
export const AI_SETUP_DAILY_PAID = 20;

export const aiSetupRateLimit = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: async (req) => {
    if (!req.user) return AI_SETUP_DAILY_FREE;
    const entitlement = await getEntitlement(req.user.id);
    return entitlement.pro ? AI_SETUP_DAILY_PAID : AI_SETUP_DAILY_FREE;
  },
  // A failed draft (AI down, bad input) or an answer without a plan does not use up the day's tries.
  skipFailedRequests: true,
  requestWasSuccessful: (_req, res) => res.statusCode < 400 && !res.locals.nothingPlanned,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? 'anonymous'),
  message: {
    error: {
      code: 'AI_SETUP_DAILY_LIMIT',
      message: 'You have used today’s AI setup tries. Please try again tomorrow.',
    },
  },
});
