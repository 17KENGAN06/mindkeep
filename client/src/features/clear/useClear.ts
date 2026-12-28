import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clearApi } from '@/api/clear';
import type { ClearPeriod } from '@/types/clear';

const clearKey = ['clear'] as const;

export function useClearPreview(period: ClearPeriod | null) {
  return useQuery({
    queryKey: [...clearKey, 'preview', period?.from, period?.to],
    queryFn: () => clearApi.preview(period!),
    enabled: period !== null,
    // The number on the screen is what will be removed: never an old one.
    staleTime: 0,
    gcTime: 0,
  });
}

export function useCleanups() {
  return useQuery({ queryKey: [...clearKey, 'list'], queryFn: () => clearApi.list(), staleTime: 0 });
}

/** Tasks, nutrition, habits, money, the diary and the plan's counters may all have changed. */
export function useClearPeriod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: clearApi.clear,
    onSettled: () => void queryClient.invalidateQueries(),
  });
}

export function useRestoreCleanup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: clearApi.restore,
    onSettled: () => void queryClient.invalidateQueries(),
  });
}
