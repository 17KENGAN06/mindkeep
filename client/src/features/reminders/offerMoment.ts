import { useSyncExternalStore } from 'react';

/** What the person just wrote down: the right moment to ask about reminders for it. */
export type OfferMoment = 'water' | 'diary';

/** Quiet time after the last change, so the question does not cut in while typing. */
const QUIET_MS = 4000;

let moment: OfferMoment | null = null;
let timer: number | undefined;
const listeners = new Set<() => void>();

export function markOfferMoment(next: OfferMoment): void {
  window.clearTimeout(timer);
  if (moment) return;
  timer = window.setTimeout(() => {
    moment = next;
    listeners.forEach((listener) => listener());
  }, QUIET_MS);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Null until something was written in this visit. */
export function useOfferMoment(): OfferMoment | null {
  return useSyncExternalStore(subscribe, () => moment);
}
