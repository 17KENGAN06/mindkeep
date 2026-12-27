import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { diaryApi } from '@/api/diary';
import { dayIsFilled } from '@/features/diary/useDiaryReminder';
import { markOfferMoment } from '@/features/reminders/offerMoment';
import type { DiaryDay, DiaryDayPayload, DiaryDayResponse } from '@/types/diary';

export function useDiaryDay(date: string) {
  return useQuery({
    queryKey: ['diary', 'day', date],
    queryFn: () => diaryApi.getDay(date),
  });
}

/** Load norm, overload signal, last two weeks and the four-week chart (account today). */
export function useDiaryInsights(enabled = true) {
  return useQuery({
    queryKey: ['diary', 'insights'],
    queryFn: () => diaryApi.getInsights(),
    enabled,
    staleTime: 60_000,
  });
}

export function useDiaryRange(from: string, to: string) {
  return useQuery({
    queryKey: ['diary', 'range', from, to],
    queryFn: async () => (await diaryApi.getRange(from, to)).days,
  });
}

function emptyDay(date: string): DiaryDay {
  return {
    date,
    mood: null,
    energy: null,
    load: null,
    sleepHours: null,
    tags: [],
    text: '',
    wins: '',
    blockers: '',
    tomorrow: '',
    updatedAt: new Date().toISOString(),
  };
}

export type SaveDiaryDayVariables = { date: string; payload: DiaryDayPayload };

/**
 * Saves part of a day. The date travels with every save (a text saved while leaving a day must
 * land on that day). The day page updates at once; calendars refresh after the save.
 */
export function useSaveDiaryDay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['diary', 'save'],
    mutationFn: ({ date, payload }: SaveDiaryDayVariables) => diaryApi.saveDay(date, payload),
    onMutate: async ({ date, payload }) => {
      const key = ['diary', 'day', date];
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<DiaryDayResponse>(key);
      if (previous) {
        queryClient.setQueryData<DiaryDayResponse>(key, {
          ...previous,
          day: { ...emptyDay(date), ...previous.day, ...payload },
        });
      }
      return { previous };
    },
    onError: (_error, { date }, context) => {
      if (context?.previous) queryClient.setQueryData(['diary', 'day', date], context.previous);
    },
    onSuccess: ({ day }, { date }) => {
      if (dayIsFilled(day)) markOfferMoment('diary');
      // With quick taps another save may still be on its way: keep the newer optimistic day.
      if (queryClient.isMutating({ mutationKey: ['diary', 'save'] }) <= 1) {
        queryClient.setQueryData<DiaryDayResponse>(['diary', 'day', date], (current) =>
          current ? { ...current, day } : current,
        );
      }
      void queryClient.invalidateQueries({ queryKey: ['diary', 'range'] });
      void queryClient.invalidateQueries({ queryKey: ['diary', 'insights'] });
    },
  });
}

