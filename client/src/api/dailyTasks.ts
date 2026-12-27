import { apiClient } from '@/api/client';
import type {
  DailyTask,
  DailyTaskDayResponse,
  DailyTaskPeriodParams,
  DailyTaskPeriodResponse,
  TaskStep,
} from '@/types/dailyTask';

function periodQuery(params: DailyTaskPeriodParams): string {
  const search = new URLSearchParams({
    view: params.view,
    year: String(params.year),
  });
  if (params.view === 'month' && params.month) {
    search.set('month', String(params.month));
  }
  return search.toString();
}

export type CreateDailyTaskPayload = {
  title: string;
  minutes: number;
  date: string;
  note?: string;
};

export type UpdateDailyTaskPayload = {
  title?: string;
  minutes?: number;
  note?: string;
  details?: string;
  steps?: TaskStep[];
  completed?: boolean;
  important?: boolean;
  splitCount?: number;
  splitDone?: number;
  /** Forget the time the timer counted. */
  clearTime?: true;
  /** Move the task to another day (YYYY-MM-DD). */
  date?: string;
};

/** One task the AI planner proposes (not saved yet). */
export type PlannedTask = {
  title: string;
  minutes: number;
  date: string;
  note: string;
};

export type TaskPlannerResponse = {
  tasks: PlannedTask[];
  /** The whole period is already in the past: nothing to plan. */
  pastPeriod: boolean;
};

export const dailyTasksApi = {
  getPeriod: (params: DailyTaskPeriodParams) =>
    apiClient.get<DailyTaskPeriodResponse>(`/api/tasks?${periodQuery(params)}`),
  getDay: (date: string) =>
    apiClient.get<DailyTaskDayResponse>(`/api/tasks/day?date=${encodeURIComponent(date)}`),
  create: (payload: CreateDailyTaskPayload) =>
    apiClient.post<{ task: DailyTask }>('/api/tasks', payload),
  bulkCreate: (payload: { date: string; tasks: { title: string; minutes: number }[] }) =>
    apiClient.post<{ created: number }>('/api/tasks/bulk', payload),
  /** Several tasks, each on its own day (saved from the AI planner preview). */
  batchCreate: (payload: { tasks: PlannedTask[] }) =>
    apiClient.post<{ created: number }>('/api/tasks/batch', payload),
  /** AI planner preview: turns free text into tasks for the days from–to. Saves nothing. */
  aiPlan: (payload: { text: string; from: string; to: string }) =>
    apiClient.post<TaskPlannerResponse>('/api/tasks/ai-plan', payload),
  /** Steps the AI suggests for one task. Saves nothing. */
  aiSteps: (payload: { title: string; minutes: number; text: string }) =>
    apiClient.post<{ steps: string[]; details: string }>('/api/tasks/ai-steps', payload, {
      timeoutMs: 75_000,
    }),
  copyDay: (payload: { from: string; to: string[] }) =>
    apiClient.post<{ created: number }>('/api/tasks/copy', payload),
  update: (id: string, payload: UpdateDailyTaskPayload) =>
    apiClient.patch<{ task: DailyTask }>(`/api/tasks/${id}`, payload),
  /** Moves the task to Habits; its unfinished copies from today on are removed. */
  toHabit: (id: string, timesPerWeek: number) =>
    apiClient.post<{ removedTasks: number }>(`/api/tasks/${id}/habit`, { timesPerWeek }),
  remove: (id: string) => apiClient.delete<{ success: boolean }>(`/api/tasks/${id}`),
};
