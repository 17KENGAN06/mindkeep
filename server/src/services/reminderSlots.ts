export type WaterSchedule = { waterFrom: string; waterTo: string; waterEvery: number };

/** A glass logged this recently makes the next reminder pointless. */
export const WATER_QUIET_MS = 30 * 60_000;

export function clockMinutes(clock: string): number {
  const [hour = 0, minute = 0] = clock.split(':').map(Number);
  return hour * 60 + minute;
}

function toClock(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** The latest water reminder time that has come by `now` ("HH:MM"), or null before the first one. */
export function currentWaterSlot(schedule: WaterSchedule, now: string): string | null {
  const from = clockMinutes(schedule.waterFrom);
  const until = Math.min(clockMinutes(now), clockMinutes(schedule.waterTo));
  if (until < from || schedule.waterEvery <= 0) return null;
  return toClock(from + Math.floor((until - from) / schedule.waterEvery) * schedule.waterEvery);
}

/** `now` is inside the first `minutes` after `slot`: a server that was down does not send late ones. */
export function isFresh(slot: string, now: string, minutes: number): boolean {
  const late = clockMinutes(now) - clockMinutes(slot);
  return late >= 0 && late < minutes;
}
