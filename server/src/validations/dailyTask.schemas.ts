import { z } from 'zod';

export const dailyTaskPeriodQuerySchema = z
  .object({
    view: z.enum(['month', 'year']).default('month'),
    year: z.coerce.number().int().min(2000).max(2100),
    month: z.coerce.number().int().min(1).max(12).optional(),
  })
  .transform((value) => {
    if (value.view === 'month' && value.month == null) {
      return { ...value, month: new Date().getUTCMonth() + 1 };
    }
    return value;
  });

export const dailyTaskDayQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

/** Most steps one task may hold. */
export const TASK_STEPS_MAX = 50;
export const TASK_STEP_TEXT_MAX = 200;
export const TASK_DETAILS_MAX = 5000;

export const taskStepSchema = z.object({
  /** Made by the client, so a step keeps its place while it is edited. */
  id: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/),
  text: z.string().trim().min(1).max(TASK_STEP_TEXT_MAX),
  done: z.boolean().default(false),
});

const taskStepsSchema = z
  .array(taskStepSchema)
  .max(TASK_STEPS_MAX)
  .refine((steps) => new Set(steps.map((step) => step.id)).size === steps.length, {
    message: 'Step ids must be unique',
  });

/** AI steps for one task: its title and time, plus what the person wants to add. */
export const taskStepsSuggestSchema = z.object({
  title: z.string().trim().min(1).max(200),
  minutes: z.coerce.number().int().min(1).max(24 * 60),
  text: z.string().trim().max(1000).optional().default(''),
});

export const createDailyTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  minutes: z.coerce.number().int().min(1).max(24 * 60),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().trim().max(500).optional().default(''),
});

export const updateDailyTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    minutes: z.coerce.number().int().min(1).max(24 * 60).optional(),
    note: z.string().trim().max(500).optional(),
    details: z.string().max(TASK_DETAILS_MAX).optional(),
    steps: taskStepsSchema.optional(),
    completed: z.boolean().optional(),
    important: z.boolean().optional(),
    splitCount: z.coerce.number().int().min(1).max(8).optional(),
    splitDone: z.coerce.number().int().min(0).max(8).optional(),
    /** Forget the time the timer counted; ticked parts stay. */
    clearTime: z.literal(true).optional(),
    /** Move the task to another day (drag on the web week board). Additive: older clients omit it. */
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field is required',
  });

export const dailyTaskIdParamsSchema = z.object({
  id: z.string().min(1),
});

/** "Make it a habit": how often the person wants to do it. */
export const taskToHabitSchema = z.object({
  timesPerWeek: z.number().int().min(1).max(7).default(7),
});

const bulkTaskItemSchema = z.object({
  title: z.string().trim().min(1).max(200),
  minutes: z.coerce.number().int().min(1).max(24 * 60),
});

export const bulkCreateDailyTasksSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tasks: z.array(bulkTaskItemSchema).min(1).max(60),
});

export const copyDailyTasksSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z
    .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .min(1)
    .max(21)
    .transform((dates) => [...new Set(dates)]),
});

const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!) / 86_400_000;
}

/** AI planner preview: free text plus the period the user is looking at (at most 6 weeks). */
export const taskPlannerSchema = z
  .object({
    text: z.string().trim().min(1).max(1000),
    from: dateKeySchema,
    to: dateKeySchema,
  })
  .refine((value) => value.from <= value.to && dayNumber(value.to) - dayNumber(value.from) <= 42, {
    message: 'Pick a period of up to 6 weeks',
    path: ['to'],
  });

/** Save several tasks at once, each on its own day (AI planner preview). */
export const batchCreateDailyTasksSchema = z.object({
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        minutes: z.coerce.number().int().min(1).max(24 * 60),
        date: dateKeySchema,
        note: z.string().trim().max(500).optional().default(''),
      }),
    )
    .min(1)
    .max(100),
});

export type TaskStep = z.infer<typeof taskStepSchema>;
export type TaskStepsSuggestInput = z.infer<typeof taskStepsSuggestSchema>;
export type TaskPlannerInput = z.infer<typeof taskPlannerSchema>;
export type BatchCreateDailyTasksInput = z.infer<typeof batchCreateDailyTasksSchema>;
export type DailyTaskPeriodQuery = z.infer<typeof dailyTaskPeriodQuerySchema>;
export type CreateDailyTaskInput = z.infer<typeof createDailyTaskSchema>;
export type TaskToHabitInput = z.infer<typeof taskToHabitSchema>;
export type UpdateDailyTaskInput = z.infer<typeof updateDailyTaskSchema>;
export type BulkCreateDailyTasksInput = z.infer<typeof bulkCreateDailyTasksSchema>;
export type CopyDailyTasksInput = z.infer<typeof copyDailyTasksSchema>;
