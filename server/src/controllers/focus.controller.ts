import type { Request, Response } from 'express';
import { focusService } from '@/services/focus.service.js';
import { AppError } from '@/utils/AppError.js';
import type { FocusActionInput } from '@/validations/focus.schemas.js';

function requireUserId(req: Request): string {
  if (!req.user) {
    throw new AppError('Authentication required', { statusCode: 401, code: 'UNAUTHORIZED' });
  }
  return req.user.id;
}

export const focusController = {
  async get(req: Request, res: Response): Promise<void> {
    res.status(200).json(await focusService.get(requireUserId(req)));
  },

  async act(req: Request, res: Response): Promise<void> {
    res.status(200).json(await focusService.act(requireUserId(req), req.body as FocusActionInput));
  },
};
