import type { Request, Response } from 'express';
import { aiSetupService } from '@/services/aiSetup.service.js';
import { AppError } from '@/utils/AppError.js';
import type { AiSetupApplyInput, AiSetupPreviewInput } from '@/validations/aiSetup.schemas.js';

function requireUserId(req: Request): string {
  if (!req.user) {
    throw new AppError('Authentication required', {
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  }
  return req.user.id;
}

export const aiSetupController = {
  async preview(req: Request, res: Response): Promise<void> {
    const result = await aiSetupService.preview(
      requireUserId(req),
      req.body as AiSetupPreviewInput,
      req.header('x-app-language') ?? req.header('accept-language'),
    );
    // Nothing could be planned, only explained: this does not use up one of the day's tries.
    res.locals.nothingPlanned =
      result.habits.length + result.tasks.length + result.notes.length === 0 && !result.nutrition;
    res.status(200).json(result);
  },

  async apply(req: Request, res: Response): Promise<void> {
    const result = await aiSetupService.apply(requireUserId(req), req.body as AiSetupApplyInput);
    res.status(201).json(result);
  },
};
