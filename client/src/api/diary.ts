import { apiClient } from '@/api/client';
import type { DiaryDay, DiaryDayPayload, DiaryDayResponse, DiaryInsights, DiaryRangeDay } from '@/types/diary';

export const diaryApi = {
  getDay: (date: string) => apiClient.get<DiaryDayResponse>(`/api/diary/day/${date}`),
  saveDay: (date: string, payload: DiaryDayPayload) =>
    apiClient.put<{ day: DiaryDay }>(`/api/diary/day/${date}`, payload),
  getRange: (from: string, to: string) =>
    apiClient.get<{ days: DiaryRangeDay[] }>(`/api/diary/range?from=${from}&to=${to}`),
  getInsights: () => apiClient.get<DiaryInsights>('/api/diary/insights'),
};
