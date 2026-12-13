import { Router } from 'express';
import { noteFolderController } from '@/controllers/noteFolder.controller.js';
import { asyncHandler } from '@/middleware/asyncHandler.js';
import { requireAuth } from '@/middleware/auth.middleware.js';
import { validate } from '@/middleware/validate.js';
import {
  createNoteFolderSchema,
  noteFolderIdParamsSchema,
  updateNoteFolderSchema,
} from '@/validations/noteFolder.schemas.js';

export const noteFolderRouter = Router();

noteFolderRouter.use(requireAuth);

noteFolderRouter.get('/', asyncHandler((req, res) => noteFolderController.list(req, res)));

noteFolderRouter.post(
  '/',
  validate(createNoteFolderSchema),
  asyncHandler((req, res) => noteFolderController.create(req, res)),
);

noteFolderRouter.patch(
  '/:id',
  validate(noteFolderIdParamsSchema, 'params'),
  validate(updateNoteFolderSchema),
  asyncHandler((req, res) => noteFolderController.update(req, res)),
);

noteFolderRouter.delete(
  '/:id',
  validate(noteFolderIdParamsSchema, 'params'),
  asyncHandler((req, res) => noteFolderController.remove(req, res)),
);
