import { Router } from 'express';
import { dailyTaskController } from '@/controllers/dailyTask.controller.js';
import { asyncHandler } from '@/middleware/asyncHandler.js';
import { requireAuth } from '@/middleware/auth.middleware.js';
import { taskPlannerRateLimit } from '@/middleware/taskPlannerRateLimit.js';
import { taskStepsRateLimit } from '@/middleware/taskStepsRateLimit.js';
import { validate } from '@/middleware/validate.js';
import {
  batchCreateDailyTasksSchema,
  bulkCreateDailyTasksSchema,
  copyDailyTasksSchema,
  createDailyTaskSchema,
  dailyTaskDayQuerySchema,
  dailyTaskIdParamsSchema,
  dailyTaskPeriodQuerySchema,
  taskPlannerSchema,
  taskStepsSuggestSchema,
  taskToHabitSchema,
  updateDailyTaskSchema,
} from '@/validations/dailyTask.schemas.js';

export const dailyTaskRouter = Router();

dailyTaskRouter.use(requireAuth);

dailyTaskRouter.get(
  '/',
  validate(dailyTaskPeriodQuerySchema, 'query'),
  asyncHandler((req, res) => dailyTaskController.listPeriod(req, res)),
);

dailyTaskRouter.get(
  '/day',
  validate(dailyTaskDayQuerySchema, 'query'),
  asyncHandler((req, res) => dailyTaskController.listDay(req, res)),
);

dailyTaskRouter.post(
  '/',
  validate(createDailyTaskSchema),
  asyncHandler((req, res) => dailyTaskController.create(req, res)),
);

dailyTaskRouter.post(
  '/bulk',
  validate(bulkCreateDailyTasksSchema),
  asyncHandler((req, res) => dailyTaskController.bulkCreate(req, res)),
);

dailyTaskRouter.post(
  '/batch',
  validate(batchCreateDailyTasksSchema),
  asyncHandler((req, res) => dailyTaskController.batchCreate(req, res)),
);

dailyTaskRouter.post(
  '/ai-plan',
  taskPlannerRateLimit,
  validate(taskPlannerSchema),
  asyncHandler((req, res) => dailyTaskController.aiPlan(req, res)),
);

/** Suggests steps for one task; nothing is saved. */
dailyTaskRouter.post(
  '/ai-steps',
  taskStepsRateLimit,
  validate(taskStepsSuggestSchema),
  asyncHandler((req, res) => dailyTaskController.aiSteps(req, res)),
);

dailyTaskRouter.post(
  '/copy',
  validate(copyDailyTasksSchema),
  asyncHandler((req, res) => dailyTaskController.copyDay(req, res)),
);

dailyTaskRouter.post(
  '/:id/habit',
  validate(dailyTaskIdParamsSchema, 'params'),
  validate(taskToHabitSchema),
  asyncHandler((req, res) => dailyTaskController.toHabit(req, res)),
);

dailyTaskRouter.patch(
  '/:id',
  validate(dailyTaskIdParamsSchema, 'params'),
  validate(updateDailyTaskSchema),
  asyncHandler((req, res) => dailyTaskController.update(req, res)),
);

dailyTaskRouter.delete(
  '/:id',
  validate(dailyTaskIdParamsSchema, 'params'),
  asyncHandler((req, res) => dailyTaskController.remove(req, res)),
);
