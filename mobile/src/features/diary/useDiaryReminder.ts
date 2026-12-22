import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { diaryApi } from '../../api/diary';
import type { DiaryDay } from '../../types/diary';

const KEY = ['diary', 'reminder'];

type Reminder = { time: string | null };

/** Evening reminder time of the account ("HH:MM"); null = off. */
export function useDiaryReminder(enabled = true) {
  return useQuery({
    queryKey: KEY,
    queryFn: () => diaryApi.getReminder(),
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function useSetDiaryReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (time: string | null) => diaryApi.setReminder(time),
    onMutate: async (time) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      const previous = queryClient.getQueryData<Reminder>(KEY);
      queryClient.setQueryData<Reminder>(KEY, { time });
      return { previous };
    },
    onError: (_error, _time, context) => queryClient.setQueryData(KEY, context?.previous),
  });
}

/** The day already says how it went: a state is marked or something is written. */
export function dayIsFilled(day: DiaryDay | null): boolean {
  if (!day) return false;
  return day.mood !== null || [day.text, day.wins, day.blockers].some((text) => text.trim() !== '');
}
