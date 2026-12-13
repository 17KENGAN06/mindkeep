import type { Request, Response } from 'express';
import { noteFolderService } from '@/services/noteFolder.service.js';
import { AppError } from '@/utils/AppError.js';
import type {
  CreateNoteFolderInput,
  UpdateNoteFolderInput,
} from '@/validations/noteFolder.schemas.js';

function requireUserId(req: Request): string {
  if (!req.user) {
    throw new AppError('Authentication required', { statusCode: 401, code: 'UNAUTHORIZED' });
  }
  return req.user.id;
}

export class NoteFolderController {
  async list(req: Request, res: Response): Promise<void> {
    const folders = await noteFolderService.list(requireUserId(req));
    res.status(200).json({ folders });
  }

  async create(req: Request, res: Response): Promise<void> {
    const folder = await noteFolderService.create(requireUserId(req), req.body as CreateNoteFolderInput);
    res.status(201).json({ folder });
  }

  async update(req: Request, res: Response): Promise<void> {
    const folder = await noteFolderService.update(
      requireUserId(req),
      req.params.id as string,
      req.body as UpdateNoteFolderInput,
    );
    res.status(200).json({ folder });
  }

  async remove(req: Request, res: Response): Promise<void> {
    const result = await noteFolderService.remove(requireUserId(req), req.params.id as string);
    res.status(200).json(result);
  }
}

export const noteFolderController = new NoteFolderController();
