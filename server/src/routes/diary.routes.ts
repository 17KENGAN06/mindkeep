import { Router } from 'express';
import { diaryController } from '@/controllers/diary.controller.js';
import { asyncHandler } from '@/middleware/asyncHandler.js';
import { requireAuth } from '@/middleware/auth.middleware.js';
import { validate } from '@/middleware/validate.js';
import {
  diaryDateParamsSchema,
  diaryInsightsQuerySchema,
  diaryRangeQuerySchema,
  upsertDiaryDaySchema,
} from '@/validations/diary.schemas.js';

export const diaryRouter = Router();

diaryRouter.use(requireAuth);

diaryRouter.get(
  '/range',
  validate(diaryRangeQuerySchema, 'query'),
  asyncHandler((req, res) => diaryController.listRange(req, res)),
);

diaryRouter.get(
  '/insights',
  validate(diaryInsightsQuerySchema, 'query'),
  asyncHandler((req, res) => diaryController.insights(req, res)),
);

diaryRouter.get(
  '/day/:date',
  validate(diaryDateParamsSchema, 'params'),
  asyncHandler((req, res) => diaryController.getDay(req, res)),
);

diaryRouter.put(
  '/day/:date',
  validate(diaryDateParamsSchema, 'params'),
  validate(upsertDiaryDaySchema),
  asyncHandler((req, res) => diaryController.upsertDay(req, res)),
);
