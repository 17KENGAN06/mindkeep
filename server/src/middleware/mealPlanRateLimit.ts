import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { getEntitlement } from '@/services/entitlements.service.js';

/** Other dishes a day per signed-in user. */
export const MEAL_SWAPS_DAILY_FREE = 5;
export const MEAL_SWAPS_DAILY_PAID = 40;

/**
 * Menus are counted per week in the database (mealPlan.service). This only stops a burst of
 * requests, failed ones included.
 */
export const mealPlanRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? 'anonymous'),
  message: {
    error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' },
  },
});

export const mealSwapRateLimit = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: async (req) => {
    if (!req.user) return MEAL_SWAPS_DAILY_FREE;
    const entitlement = await getEntitlement(req.user.id);
    return entitlement.pro ? MEAL_SWAPS_DAILY_PAID : MEAL_SWAPS_DAILY_FREE;
  },
  skipFailedRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? 'anonymous'),
  message: {
    error: {
      code: 'MEAL_SWAP_DAILY_LIMIT',
      message: 'You have used today’s dish swaps. Please try again tomorrow.',
    },
  },
});
