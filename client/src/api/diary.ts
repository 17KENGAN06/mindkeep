import { apiClient } from '@/api/client';
import type { DiaryDay, DiaryDayPayload, DiaryDayResponse, DiaryInsights, DiaryRangeDay } from '@/types/diary';

export const diaryApi = {
  getDay: (date: string) => apiClient.get<DiaryDayResponse>(`/api/diary/day/${date}`),
  saveDay: (date: string, payload: DiaryDayPayload) =>
    apiClient.put<{ day: DiaryDay }>(`/api/diary/day/${date}`, payload),
  getRange: (from: string, to: string) =>
    apiClient.get<{ days: DiaryRangeDay[] }>(`/api/diary/range?from=${from}&to=${to}`),
  getReminder: () => apiClient.get<{ time: string | null }>('/api/diary/reminder'),
  setReminder: (time: string | null) =>
    apiClient.put<{ time: string | null }>('/api/diary/reminder', { time }),
  getInsights: () => apiClient.get<DiaryInsights>('/api/diary/insights'),
};
