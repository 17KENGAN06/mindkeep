import { apiClient } from './client';
import type {
  CreateDailyTaskPayload,
  DailyTask,
  DailyTaskDayResponse,
  DailyTaskPeriodResponse,
  UpdateDailyTaskPayload,
} from '../types/dailyTask';

export const dailyTasksApi = {
  getPeriod: (year: number, month: number) =>
    apiClient.get<DailyTaskPeriodResponse>(`/api/tasks?view=month&year=${year}&month=${month}`),
  getYear: (year: number) =>
    apiClient.get<DailyTaskPeriodResponse>(`/api/tasks?view=year&year=${year}`),
  getDay: (date: string) =>
    apiClient.get<DailyTaskDayResponse>(`/api/tasks/day?date=${encodeURIComponent(date)}`),
  create: (payload: CreateDailyTaskPayload) =>
    apiClient.post<{ task: DailyTask }>('/api/tasks', payload),
  update: (id: string, payload: UpdateDailyTaskPayload) =>
    apiClient.patch<{ task: DailyTask }>(`/api/tasks/${id}`, payload),
  remove: (id: string) => apiClient.delete<{ success: boolean }>(`/api/tasks/${id}`),
  /** Moves the task to Habits; its unfinished copies from today on are removed. */
  toHabit: (id: string, timesPerWeek: number) =>
    apiClient.post<{ removedTasks: number }>(`/api/tasks/${id}/habit`, { timesPerWeek }),
  bulkCreate: (payload: { date: string; tasks: { title: string; minutes: number }[] }) =>
    apiClient.post<{ created: number }>('/api/tasks/bulk', payload),
  copyDay: (payload: { from: string; to: string[] }) =>
    apiClient.post<{ created: number }>('/api/tasks/copy', payload),
};
