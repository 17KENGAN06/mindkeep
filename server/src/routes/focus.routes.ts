import { Router } from 'express';
import { focusController } from '@/controllers/focus.controller.js';
import { asyncHandler } from '@/middleware/asyncHandler.js';
import { requireAuth } from '@/middleware/auth.middleware.js';
import { validate } from '@/middleware/validate.js';
import { focusActionSchema } from '@/validations/focus.schemas.js';

/** The task timer: one per account, so it survives a closed tab and shows on every device. */
export const focusRouter = Router();

focusRouter.use(requireAuth);

focusRouter.get(
  '/',
  asyncHandler((req, res) => focusController.get(req, res)),
);

focusRouter.post(
  '/',
  validate(focusActionSchema),
  asyncHandler((req, res) => focusController.act(req, res)),
);
