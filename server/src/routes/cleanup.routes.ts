import { Router } from 'express';
import { cleanupController } from '@/controllers/cleanup.controller.js';
import { asyncHandler } from '@/middleware/asyncHandler.js';
import { requireAuth } from '@/middleware/auth.middleware.js';
import { validate } from '@/middleware/validate.js';
import {
  cleanupIdParamsSchema,
  cleanupPeriodSchema,
  cleanupSchema,
} from '@/validations/cleanup.schemas.js';

export const cleanupRouter = Router();

cleanupRouter.use(requireAuth);

cleanupRouter.get(
  '/',
  asyncHandler((req, res) => cleanupController.list(req, res)),
);

cleanupRouter.get(
  '/preview',
  validate(cleanupPeriodSchema, 'query'),
  asyncHandler((req, res) => cleanupController.preview(req, res)),
);

cleanupRouter.post(
  '/',
  validate(cleanupSchema),
  asyncHandler((req, res) => cleanupController.clear(req, res)),
);

cleanupRouter.post(
  '/:id/restore',
  validate(cleanupIdParamsSchema, 'params'),
  asyncHandler((req, res) => cleanupController.restore(req, res)),
);
