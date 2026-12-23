import { Router } from 'express';
import { reminderDeviceController } from '@/controllers/reminderDevice.controller.js';
import { asyncHandler } from '@/middleware/asyncHandler.js';
import { requireAuth } from '@/middleware/auth.middleware.js';
import { validate } from '@/middleware/validate.js';
import {
  reminderDeviceParamsSchema,
  reminderDeviceSchema,
  reminderScheduleSchema,
} from '@/validations/reminderDevice.schemas.js';

/** Water and diary reminders: a shared schedule, switched on per device. */
export const reminderDeviceRouter = Router();

reminderDeviceRouter.use(requireAuth);

reminderDeviceRouter.get(
  '/:deviceId',
  validate(reminderDeviceParamsSchema, 'params'),
  asyncHandler((req, res) => reminderDeviceController.get(req, res)),
);

reminderDeviceRouter.put(
  '/:deviceId',
  validate(reminderDeviceParamsSchema, 'params'),
  validate(reminderDeviceSchema),
  asyncHandler((req, res) => reminderDeviceController.updateDevice(req, res)),
);

reminderDeviceRouter.put(
  '/:deviceId/schedule',
  validate(reminderDeviceParamsSchema, 'params'),
  validate(reminderScheduleSchema),
  asyncHandler((req, res) => reminderDeviceController.updateSchedule(req, res)),
);
