import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { diaryApi } from '@/api/diary';
import type { DiaryDay } from '@/types/diary';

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

/** "HH:MM" on the clock of the account zone. */
export function clockInZone(at: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone,
    }).format(at);
  } catch {
    return at.toTimeString().slice(0, 5);
  }
}

/** The day already says how it went: a state is marked or something is written. */
export function dayIsFilled(day: DiaryDay | null): boolean {
  if (!day) return false;
  return day.mood !== null || [day.text, day.wins, day.blockers].some((text) => text.trim() !== '');
}

/** What this browser did with a day's reminder: hidden until a moment, and the pop-up sent. */
export type ReminderMemory = { date: string; hiddenUntil: number; notified: boolean };

const memoryKey = (userId: string) => `mk_diary_reminder:${userId}`;

export function readReminderMemory(userId: string, date: string): ReminderMemory {
  try {
    const saved = JSON.parse(
      localStorage.getItem(memoryKey(userId)) ?? 'null',
    ) as ReminderMemory | null;
    if (saved?.date === date) return saved;
  } catch {
    // Private mode or a broken value: the reminder just starts fresh.
  }
  return { date, hiddenUntil: 0, notified: false };
}

export function writeReminderMemory(userId: string, memory: ReminderMemory): void {
  try {
    localStorage.setItem(memoryKey(userId), JSON.stringify(memory));
  } catch {
    // Not saved: the reminder may ask again after a reload.
  }
}
