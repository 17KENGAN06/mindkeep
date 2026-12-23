import type { ReminderSchedule } from '../../api/reminderDevice';
import { dateKeyInZone, shiftDateKey, zonedTime } from '../../utils/date';

export type WaterSchedule = Pick<ReminderSchedule, 'waterFrom' | 'waterTo' | 'waterEvery'>;

/** Days ahead at most; opening the app moves the window on. */
const WATER_DAYS = 7;

export function clockMinutes(clock: string): number {
  const [hour = 0, minute = 0] = clock.split(':').map(Number);
  return hour * 60 + minute;
}

export function toClock(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** Every reminder time of a day (same rule as the server's reminderSlots.ts). */
export function waterSlots({ waterFrom, waterTo, waterEvery }: WaterSchedule): string[] {
  const slots: string[] = [];
  if (waterEvery <= 0) return slots;
  for (let at = clockMinutes(waterFrom); at <= clockMinutes(waterTo); at += waterEvery) {
    slots.push(toClock(at));
  }
  return slots;
}

/** The next water reminders: none left today once the goal is met, none right after a glass. */
export function planWater(input: {
  schedule: WaterSchedule;
  timeZone: string;
  now: number;
  goalMet: boolean;
  /** No reminder before this moment: a glass was just logged. */
  quietUntil: number;
  limit: number;
}): { key: string; when: Date }[] {
  const { timeZone, now } = input;
  const today = dateKeyInZone(new Date(now), timeZone);
  const slots = waterSlots(input.schedule);
  const plan: { key: string; when: Date }[] = [];
  for (let day = input.goalMet ? 1 : 0; day < WATER_DAYS; day += 1) {
    const key = shiftDateKey(today, day);
    for (const slot of slots) {
      const [hour = 0, minute = 0] = slot.split(':').map(Number);
      const when = zonedTime(key, hour, minute, timeZone);
      if (when.getTime() <= now + 30_000 || when.getTime() < input.quietUntil) continue;
      if (plan.length >= input.limit) return plan;
      plan.push({ key, when });
    }
  }
  return plan;
}
