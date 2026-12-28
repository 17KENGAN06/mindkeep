import type { Request, Response } from 'express';
import { cleanupService } from '@/services/cleanup.service.js';
import { AppError } from '@/utils/AppError.js';
import type { CleanupInput, CleanupPeriod } from '@/validations/cleanup.schemas.js';

function requireUserId(req: Request): string {
  if (!req.user) {
    throw new AppError('Authentication required', { statusCode: 401, code: 'UNAUTHORIZED' });
  }
  return req.user.id;
}

export class CleanupController {
  async list(req: Request, res: Response): Promise<void> {
    res.status(200).json(await cleanupService.list(requireUserId(req)));
  }

  async preview(req: Request, res: Response): Promise<void> {
    const period = req.query as unknown as CleanupPeriod;
    res.status(200).json(await cleanupService.preview(requireUserId(req), period));
  }

  async clear(req: Request, res: Response): Promise<void> {
    res.status(200).json(await cleanupService.clear(requireUserId(req), req.body as CleanupInput));
  }

  async restore(req: Request, res: Response): Promise<void> {
    res.status(200).json(await cleanupService.restore(requireUserId(req), req.params.id as string));
  }
}

export const cleanupController = new CleanupController();
