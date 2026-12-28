import { apiClient } from '@/api/client';
import type { Cleanup, ClearPayload, ClearPeriod, ClearPreview } from '@/types/clear';

export const clearApi = {
  list: () => apiClient.get<{ cleanups: Cleanup[] }>('/api/cleanup'),
  preview: ({ from, to }: ClearPeriod) =>
    apiClient.get<ClearPreview>(`/api/cleanup/preview?from=${from}&to=${to}`),
  clear: (payload: ClearPayload) =>
    apiClient.post<{ id: string; expiresAt: string }>('/api/cleanup', payload, {
      timeoutMs: 30_000,
    }),
  restore: (id: string) =>
    apiClient.post<{ success: true }>(`/api/cleanup/${id}/restore`, {}, { timeoutMs: 30_000 }),
};
