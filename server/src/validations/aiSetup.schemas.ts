import { z } from 'zod';

/** Sections AI setup can fill. Review and finance are not planned by AI. */
export const AI_SETUP_MODULES = ['tasks', 'habits', 'nutrition', 'notes'] as const;
export type AiSetupModule = (typeof AI_SETUP_MODULES)[number];

export const AI_SETUP_FIELD_MAX = 3000;
export const AI_SETUP_TEXT_MIN = 10;
export const AI_SETUP_GOAL_MAX = 1000;
export const AI_SETUP_TEXT_MAX = 8000;
export const AI_SETUP_MAX_HABITS = 10;
export const AI_SETUP_MAX_TASK_RULES = 20;
export const AI_SETUP_MAX_NOTES = 5;
/** Steps inside one planned task. */
export const AI_SETUP_MAX_STEPS = 15;
export const AI_SETUP_STEP_MAX = 200;

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const period = z.enum(['week', 'month']);
/** First day of a plan made ahead; left out = from today (apps up to 1.3.0 never send it). */
const planStart = dateKey
  .refine((key) => {
    const day = new Date(`${key}T12:00:00Z`);
    return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === key;
  }, 'Invalid date')
  .nullable()
  .optional();
const aiSetupModule = z.enum(AI_SETUP_MODULES);
const sectionText = z.string().trim().max(AI_SETUP_FIELD_MAX).optional().default('');
const weekday = z.number().int().min(1).max(7);
export const bodySexSchema = z.enum(['male', 'female']);
export const bodyActivitySchema = z.enum(['sedentary', 'light', 'moderate', 'high', 'athlete']);

/** Numbers typed into the nutrition fields; they win over what the AI reads from the text. */
const nutritionNumbers = z
  .object({
    currentWeightKg: z.coerce.number().min(20).max(400).nullable().optional(),
    weightGoalKg: z.coerce.number().min(20).max(400).nullable().optional(),
    calorieGoal: z.coerce.number().int().min(500).max(10000).nullable().optional(),
    stepsGoal: z.coerce.number().int().min(1000).max(100000).nullable().optional(),
    waterGoal: z.coerce.number().int().min(1).max(20).nullable().optional(),
    bodySex: bodySexSchema.nullable().optional(),
    bodyAge: z.coerce.number().int().min(10).max(120).nullable().optional(),
    bodyHeightCm: z.coerce.number().int().min(80).max(250).nullable().optional(),
    bodyActivity: bodyActivitySchema.nullable().optional(),
  })
  .optional();

/** Short answers to the questions of each section; they make the plan concrete. */
const answers = z
  .object({
    tasks: z
      .object({
        goal: z.string().trim().max(AI_SETUP_GOAL_MAX).optional().default(''),
        deadline: dateKey.nullable().optional().default(null),
        minutesPerDay: z.coerce.number().int().min(5).max(720).nullable().optional().default(null),
        days: z.array(weekday).max(7).optional().default([]),
      })
      .optional(),
    habits: z
      .object({
        items: z
          .array(
            z.object({
              title: z.string().trim().min(1).max(70),
              timesPerWeek: z.coerce.number().int().min(1).max(7),
              time: clockTime.nullable().optional().default(null),
            }),
          )
          .max(AI_SETUP_MAX_HABITS)
          .optional()
          .default([]),
      })
      .optional(),
    notes: z
      .object({
        why: z.string().trim().max(600).optional().default(''),
        obstacles: z.string().trim().max(600).optional().default(''),
      })
      .optional(),
  })
  .optional()
  .default({});

/** Characters the person wrote in the picked sections (free text and answers). */
export function aiSetupWrittenLength(value: {
  modules: readonly string[];
  texts: Record<AiSetupModule, string>;
  answers?: z.infer<typeof answers>;
}): number {
  const picked = new Set(value.modules);
  let length = AI_SETUP_MODULES.filter((module) => picked.has(module)).reduce(
    (sum, module) => sum + value.texts[module].length,
    0,
  );
  const given = value.answers ?? {};
  if (picked.has('tasks') && given.tasks) length += given.tasks.goal.length;
  if (picked.has('habits') && given.habits) {
    length += given.habits.items.reduce(
      (sum, item) => sum + item.title.length + AI_SETUP_TEXT_MIN,
      0,
    );
  }
  if (picked.has('notes') && given.notes)
    length += given.notes.why.length + given.notes.obstacles.length;
  return length;
}

/** Build a draft plan. Only the sections listed in `modules` are read and planned. */
export const aiSetupPreviewSchema = z
  .object({
    period,
    start: planStart,
    modules: z.array(aiSetupModule).min(1).max(AI_SETUP_MODULES.length),
    texts: z
      .object({
        tasks: sectionText,
        habits: sectionText,
        nutrition: sectionText,
        notes: sectionText,
      })
      .default({ tasks: '', habits: '', nutrition: '', notes: '' }),
    nutrition: nutritionNumbers,
    answers,
    /** The client can show what the AI cannot do; without it an empty plan stays an error. */
    explain: z.boolean().optional().default(false),
  })
  .superRefine((value, ctx) => {
    const picked = new Set(value.modules);
    const length = aiSetupWrittenLength(value);
    const numbers = picked.has('nutrition')
      ? Object.values(value.nutrition ?? {}).some((item) => item !== null && item !== undefined)
      : false;
    if (length < AI_SETUP_TEXT_MIN && !numbers) {
      ctx.addIssue({
        code: 'custom',
        message: `Write at least ${AI_SETUP_TEXT_MIN} characters`,
        path: ['texts'],
      });
    }
    if (length > AI_SETUP_TEXT_MAX) {
      ctx.addIssue({
        code: 'custom',
        message: `Keep it under ${AI_SETUP_TEXT_MAX} characters`,
        path: ['texts'],
      });
    }
  });

export const aiSetupHabitSchema = z.object({
  title: z.string().trim().min(1).max(70),
  timesPerWeek: z.coerce.number().int().min(1).max(7),
  time: clockTime.nullable().optional().default(null),
  /** Minutes per time, used only if the person turns the habit into a task. */
  minutes: z.coerce.number().int().min(1).max(1440).nullable().optional().default(null),
});

/** A task rule: every day, on weekdays, or on exact dates. Expanded into daily tasks on save. */
export const aiSetupTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    minutes: z.coerce
      .number()
      .int()
      .min(1)
      .max(24 * 60),
    everyDay: z.boolean().default(false),
    weekdays: z.array(z.number().int().min(1).max(7)).max(7).default([]),
    dates: z.array(dateKey).max(62).default([]),
    time: clockTime.nullable().optional().default(null),
    note: z.string().trim().max(300).optional().default(''),
    /** What to do inside the task; saved as its steps on every day. */
    steps: z
      .array(z.string().trim().min(1).max(AI_SETUP_STEP_MAX))
      .max(AI_SETUP_MAX_STEPS)
      .optional()
      .default([]),
  })
  .refine((task) => task.everyDay || task.weekdays.length > 0 || task.dates.length > 0, {
    message: 'Pick at least one day',
    path: ['weekdays'],
  });

export const aiSetupNutritionSchema = z.object({
  calorieGoal: z.coerce.number().int().min(500).max(10000).nullable().default(null),
  waterGoal: z.coerce.number().int().min(1).max(20).nullable().default(null),
  stepsGoal: z.coerce.number().int().min(1000).max(100000).nullable().default(null),
  weightGoalKg: z.coerce.number().min(20).max(400).nullable().default(null),
  currentWeightKg: z.coerce.number().min(20).max(400).nullable().default(null),
  /** "Lose 5 kg" = -5: turned into a target once the current weight is known. */
  weightChangeKg: z.coerce.number().min(-150).max(150).nullable().default(null),
  bodySex: bodySexSchema.nullable().default(null),
  bodyAge: z.coerce.number().int().min(10).max(120).nullable().default(null),
  bodyHeightCm: z.coerce.number().int().min(80).max(250).nullable().default(null),
  bodyActivity: bodyActivitySchema.nullable().default(null),
});

export const aiSetupNoteSchema = z.object({
  title: z.string().trim().min(1).max(120),
  content: z.string().trim().min(1).max(4000),
});

/** Save the (edited) plan. Nothing is written before this call. */
export const aiSetupApplySchema = z
  .object({
    period,
    start: planStart,
    habits: z.array(aiSetupHabitSchema).max(AI_SETUP_MAX_HABITS).default([]),
    tasks: z.array(aiSetupTaskSchema).max(AI_SETUP_MAX_TASK_RULES).default([]),
    nutrition: aiSetupNutritionSchema.nullable().default(null),
    notes: z.array(aiSetupNoteSchema).max(AI_SETUP_MAX_NOTES).default([]),
    enableModules: z.array(aiSetupModule).max(AI_SETUP_MODULES.length).default([]),
  })
  .refine(
    (plan) =>
      plan.habits.length > 0 ||
      plan.tasks.length > 0 ||
      plan.notes.length > 0 ||
      (plan.nutrition !== null && Object.values(plan.nutrition).some((value) => value !== null)),
    { message: 'The plan is empty', path: ['habits'] },
  );

export type AiSetupPeriod = z.infer<typeof period>;
export type AiSetupPreviewInput = z.infer<typeof aiSetupPreviewSchema>;
export type AiSetupApplyInput = z.infer<typeof aiSetupApplySchema>;
export type AiSetupHabit = z.infer<typeof aiSetupHabitSchema>;
export type AiSetupTask = z.infer<typeof aiSetupTaskSchema>;
export type AiSetupNutrition = z.infer<typeof aiSetupNutritionSchema>;
export type AiSetupNote = z.infer<typeof aiSetupNoteSchema>;
