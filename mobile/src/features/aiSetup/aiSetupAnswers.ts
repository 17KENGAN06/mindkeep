import type { AiSetupAnswers, AiSetupModule } from '../../types/aiSetup';
import type { BodyActivity, BodySex } from '../../types/nutrition';

/** Same as the server: picked sections need this much written (or typed nutrition numbers). */
export const AI_SETUP_TEXT_MIN = 10;
export const AI_SETUP_TEXT_MAX = 8000;
export const AI_SETUP_FIELD_MAX = 3000;
export const AI_SETUP_GOAL_MAX = 1000;
export const AI_SETUP_MAX_HABITS = 10;

export type HabitRow = { title: string; timesPerWeek: number; time: string };

/** What the person filled in on the question step, kept as strings while typing. */
export type AnswersState = {
  tasks: { goal: string; deadline: string; minutesPerDay: string; days: number[] };
  habits: HabitRow[];
  notes: { why: string; obstacles: string };
  body: {
    bodySex: BodySex | '';
    bodyAge: string;
    bodyHeightCm: string;
    bodyActivity: BodyActivity | '';
  };
};

export const EMPTY_ANSWERS: AnswersState = {
  tasks: { goal: '', deadline: '', minutesPerDay: '', days: [] },
  habits: [],
  notes: { why: '', obstacles: '' },
  body: { bodySex: '', bodyAge: '', bodyHeightCm: '', bodyActivity: '' },
};

export const TASK_MINUTES_OPTIONS = [15, 30, 45, 60, 90, 120, 180];

function intInRange(raw: string, min: number, max: number): number | null {
  const value = Math.round(Number(raw.replace(',', '.')));
  return raw.trim() && Number.isFinite(value) && value >= min && value <= max ? value : null;
}

function filledHabits(rows: HabitRow[]) {
  return rows
    .map((row) => ({ ...row, title: row.title.trim() }))
    .filter((row) => row.title)
    .slice(0, AI_SETUP_MAX_HABITS)
    .map((row) => ({ title: row.title.slice(0, 70), timesPerWeek: row.timesPerWeek, time: row.time || null }));
}

/** The answers the server gets: only picked sections, only what was filled in. */
export function answersPayload(answers: AnswersState, modules: AiSetupModule[]): AiSetupAnswers {
  const payload: AiSetupAnswers = {};
  if (modules.includes('tasks')) {
    const { goal, deadline, minutesPerDay, days } = answers.tasks;
    if (goal.trim() || deadline || minutesPerDay || days.length > 0) {
      payload.tasks = {
        goal: goal.trim().slice(0, AI_SETUP_GOAL_MAX),
        deadline: deadline || null,
        minutesPerDay: intInRange(minutesPerDay, 5, 720),
        days: [...days].sort(),
      };
    }
  }
  if (modules.includes('habits')) {
    const items = filledHabits(answers.habits);
    if (items.length > 0) payload.habits = { items };
  }
  if (modules.includes('notes')) {
    const why = answers.notes.why.trim().slice(0, 600);
    const obstacles = answers.notes.obstacles.trim().slice(0, 600);
    if (why || obstacles) payload.notes = { why, obstacles };
  }
  return payload;
}

/** Body profile from the nutrition questions (only complete, valid values). */
export function bodyPayload(answers: AnswersState) {
  return {
    bodySex: answers.body.bodySex || null,
    bodyAge: intInRange(answers.body.bodyAge, 10, 120),
    bodyHeightCm: intInRange(answers.body.bodyHeightCm, 80, 250),
    bodyActivity: answers.body.bodyActivity || null,
  };
}

/** Characters counted toward the minimum and maximum, as on the server. */
export function answersLength(answers: AnswersState, modules: AiSetupModule[]): number {
  const payload = answersPayload(answers, modules);
  let length = payload.tasks?.goal.length ?? 0;
  length += (payload.habits?.items ?? []).reduce(
    (sum, item) => sum + item.title.length + AI_SETUP_TEXT_MIN,
    0,
  );
  length += (payload.notes?.why.length ?? 0) + (payload.notes?.obstacles.length ?? 0);
  return length;
}
