import type { Request, Response } from 'express';
import { diaryService } from '@/services/diary.service.js';
import { AppError } from '@/utils/AppError.js';
import type {
  DiaryInsightsQuery,
  DiaryRangeQuery,
  DiaryReminderInput,
  UpsertDiaryDayInput,
} from '@/validations/diary.schemas.js';

function requireUserId(req: Request): string {
  if (!req.user) {
    throw new AppError('Authentication required', {
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  }
  return req.user.id;
}

export class DiaryController {
  async getDay(req: Request, res: Response): Promise<void> {
    const data = await diaryService.getDay(requireUserId(req), req.params.date as string);
    res.status(200).json(data);
  }

  async upsertDay(req: Request, res: Response): Promise<void> {
    const day = await diaryService.upsertDay(
      requireUserId(req),
      req.params.date as string,
      req.body as UpsertDiaryDayInput,
    );
    res.status(200).json({ day });
  }

  async listRange(req: Request, res: Response): Promise<void> {
    const days = await diaryService.listRange(
      requireUserId(req),
      req.query as unknown as DiaryRangeQuery,
    );
    res.status(200).json({ days });
  }

  async getReminder(req: Request, res: Response): Promise<void> {
    res.status(200).json(await diaryService.getReminder(requireUserId(req)));
  }

  async setReminder(req: Request, res: Response): Promise<void> {
    const { time } = req.body as DiaryReminderInput;
    res.status(200).json(await diaryService.setReminder(requireUserId(req), time));
  }

  async insights(req: Request, res: Response): Promise<void> {
    const data = await diaryService.getInsights(
      requireUserId(req),
      req.query as unknown as DiaryInsightsQuery,
    );
    res.status(200).json(data);
  }
}

export const diaryController = new DiaryController();
