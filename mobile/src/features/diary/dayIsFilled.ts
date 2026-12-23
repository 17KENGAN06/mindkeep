import type { DiaryDay } from '../../types/diary';

/** The day already says how it went: a state is marked or something is written. */
export function dayIsFilled(day: DiaryDay | null): boolean {
  if (!day) return false;
  return day.mood !== null || [day.text, day.wins, day.blockers].some((text) => text.trim() !== '');
}
