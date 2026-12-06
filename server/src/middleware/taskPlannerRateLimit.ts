import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

/** About 20 AI planner requests a day per signed-in user (keeps Gemini costs in check). */
export const taskPlannerRateLimit = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? 'anonymous'),
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many planner requests. Please try again tomorrow.',
    },
  },
});
