import type { DiaryDay } from '@/types/diary';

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
