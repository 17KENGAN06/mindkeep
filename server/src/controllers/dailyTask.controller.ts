import type { Request, Response } from 'express';
import { resolveAppLocale } from '@/services/emailCopy.js';
import { dailyTaskService } from '@/services/dailyTask.service.js';
import { taskPlannerService } from '@/services/taskPlanner.service.js';
import { taskStepsService } from '@/services/taskStepsAi.service.js';
import { AppError } from '@/utils/AppError.js';
import type {
  BatchCreateDailyTasksInput,
  BulkCreateDailyTasksInput,
  CopyDailyTasksInput,
  CreateDailyTaskInput,
  DailyTaskPeriodQuery,
  TaskPlannerInput,
  TaskStepsSuggestInput,
  TaskToHabitInput,
  UpdateDailyTaskInput,
} from '@/validations/dailyTask.schemas.js';

function requireUserId(req: Request): string {
  if (!req.user) {
    throw new AppError('Authentication required', {
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  }
  return req.user.id;
}

export class DailyTaskController {
  async listPeriod(req: Request, res: Response): Promise<void> {
    const result = await dailyTaskService.listByPeriod(
      requireUserId(req),
      req.query as unknown as DailyTaskPeriodQuery,
    );
    res.status(200).json(result);
  }

  async listDay(req: Request, res: Response): Promise<void> {
    const date = String(req.query.date ?? '');
    const result = await dailyTaskService.listByDay(requireUserId(req), date);
    res.status(200).json(result);
  }

  async create(req: Request, res: Response): Promise<void> {
    const task = await dailyTaskService.create(
      requireUserId(req),
      req.body as CreateDailyTaskInput,
    );
    res.status(201).json({ task });
  }

  async bulkCreate(req: Request, res: Response): Promise<void> {
    const result = await dailyTaskService.bulkCreate(
      requireUserId(req),
      req.body as BulkCreateDailyTasksInput,
    );
    res.status(201).json(result);
  }

  async batchCreate(req: Request, res: Response): Promise<void> {
    const result = await dailyTaskService.batchCreate(
      requireUserId(req),
      req.body as BatchCreateDailyTasksInput,
    );
    res.status(201).json(result);
  }

  async aiPlan(req: Request, res: Response): Promise<void> {
    const result = await taskPlannerService.plan(
      requireUserId(req),
      req.body as TaskPlannerInput,
      req.header('x-app-language') ?? req.header('accept-language'),
    );
    res.status(200).json(result);
  }

  async aiSteps(req: Request, res: Response): Promise<void> {
    const result = await taskStepsService.suggest(
      req.body as TaskStepsSuggestInput,
      req.header('x-app-language') ?? req.header('accept-language'),
    );
    res.status(200).json(result);
  }

  async copyDay(req: Request, res: Response): Promise<void> {
    const result = await dailyTaskService.copyDay(
      requireUserId(req),
      req.body as CopyDailyTasksInput,
    );
    res.status(201).json(result);
  }

  async update(req: Request, res: Response): Promise<void> {
    const locale = resolveAppLocale(req.header('x-app-language') ?? req.header('accept-language'));
    const task = await dailyTaskService.update(
      requireUserId(req),
      req.params.id as string,
      req.body as UpdateDailyTaskInput,
      locale,
    );
    res.status(200).json({ task });
  }

  async toHabit(req: Request, res: Response): Promise<void> {
    const result = await dailyTaskService.toHabit(
      requireUserId(req),
      req.params.id as string,
      req.body as TaskToHabitInput,
    );
    res.status(201).json(result);
  }

  async remove(req: Request, res: Response): Promise<void> {
    const result = await dailyTaskService.remove(requireUserId(req), req.params.id as string);
    res.status(200).json(result);
  }
}

export const dailyTaskController = new DailyTaskController();
