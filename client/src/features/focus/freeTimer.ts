import type { FreeTimer } from '@/api/focus';

const KEY = 'mk_free_timer';
export const FREE_MIN = 1;
export const FREE_MAX = 600;

type Saved = Pick<FreeTimer, 'minutes' | 'breaks'>;

/** The length chosen last time in this browser. */
export function readFreeTimer(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    const minutes = Number(saved?.minutes);
    if (Number.isInteger(minutes) && minutes >= FREE_MIN && minutes <= FREE_MAX) {
      return { minutes, breaks: saved?.breaks !== false };
    }
  } catch {
    // Private mode or damaged data: the default.
  }
  return { minutes: 30, breaks: true };
}

export function saveFreeTimer({ minutes, breaks }: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ minutes, breaks }));
  } catch {
    // Not remembered in private mode.
  }
}
