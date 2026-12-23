import type { Request, Response } from 'express';
import { resolveAppLocale } from '@/services/emailCopy.js';
import { reminderDeviceService } from '@/services/reminderDevice.service.js';
import { AppError } from '@/utils/AppError.js';
import type {
  ReminderDeviceInput,
  ReminderScheduleInput,
} from '@/validations/reminderDevice.schemas.js';

function caller(req: Request) {
  if (!req.user) {
    throw new AppError('Authentication required', { statusCode: 401, code: 'UNAUTHORIZED' });
  }
  return {
    userId: req.user.id,
    deviceId: req.params.deviceId as string,
    sessionId: req.authSessionId ?? null,
    locale: resolveAppLocale(req.header('x-app-language') ?? req.header('accept-language')),
  };
}

export const reminderDeviceController = {
  async get(req: Request, res: Response): Promise<void> {
    res.status(200).json(await reminderDeviceService.get(caller(req)));
  },

  async updateDevice(req: Request, res: Response): Promise<void> {
    res
      .status(200)
      .json(await reminderDeviceService.updateDevice(caller(req), req.body as ReminderDeviceInput));
  },

  async updateSchedule(req: Request, res: Response): Promise<void> {
    res
      .status(200)
      .json(
        await reminderDeviceService.updateSchedule(caller(req), req.body as ReminderScheduleInput),
      );
  },
};
