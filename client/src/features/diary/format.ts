type T = (key: string, options?: Record<string, unknown>) => string;

/** "4 h 20 min" in the user's language (diary.summary.* strings). */
export function hoursLabel(minutes: number, t: T): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return t('diary.summary.minutes', { m });
  if (m === 0) return t('diary.summary.hours', { h });
  return t('diary.summary.hoursMinutes', { h, m });
}
