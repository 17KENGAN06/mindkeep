import type { ReminderSchedule } from '@/api/reminderDevice';

type WaterSchedule = Pick<ReminderSchedule, 'waterFrom' | 'waterTo' | 'waterEvery'>;

export function clockMinutes(clock: string): number {
  const [hour = 0, minute = 0] = clock.split(':').map(Number);
  return hour * 60 + minute;
}

const toClock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Every reminder time of a day (same rule as the server's reminderSlots.ts). */
export function waterSlots({ waterFrom, waterTo, waterEvery }: WaterSchedule): string[] {
  const slots: string[] = [];
  if (waterEvery <= 0) return slots;
  for (let at = clockMinutes(waterFrom); at <= clockMinutes(waterTo); at += waterEvery) {
    slots.push(toClock(at));
  }
  return slots;
}

/** The latest slot that has come and is not older than `minutes`. */
export function dueWaterSlot(schedule: WaterSchedule, now: string, minutes: number): string | null {
  const slot = waterSlots(schedule)
    .filter((item) => item <= now)
    .at(-1);
  return slot && clockMinutes(now) - clockMinutes(slot) < minutes ? slot : null;
}
