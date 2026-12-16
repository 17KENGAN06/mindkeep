import { Router } from 'express';
import { aiSetupController } from '@/controllers/aiSetup.controller.js';
import { aiSetupRateLimit } from '@/middleware/aiSetupRateLimit.js';
import { asyncHandler } from '@/middleware/asyncHandler.js';
import { requireAuth } from '@/middleware/auth.middleware.js';
import { validate } from '@/middleware/validate.js';
import { aiSetupApplySchema, aiSetupPreviewSchema } from '@/validations/aiSetup.schemas.js';

export const aiSetupRouter = Router();

aiSetupRouter.use(requireAuth);

aiSetupRouter.post(
  '/preview',
  aiSetupRateLimit,
  validate(aiSetupPreviewSchema),
  asyncHandler((req, res) => aiSetupController.preview(req, res)),
);

aiSetupRouter.post(
  '/apply',
  validate(aiSetupApplySchema),
  asyncHandler((req, res) => aiSetupController.apply(req, res)),
);
