import { useSyncExternalStore } from 'react';

/** The visitor's answer about Google Analytics. Nothing is loaded from Google until it is `granted`. */
export type AnalyticsConsent = 'granted' | 'denied' | null;

const KEY = 'mk_analytics_consent';
/** After this time the banner asks again. */
const VALID_MS = 180 * 86_400_000;

type State = { consent: AnalyticsConsent; settingsOpen: boolean };

function read(): AnalyticsConsent {
  try {
    const [choice, at] = (localStorage.getItem(KEY) ?? '').split(':');
    if ((choice === 'granted' || choice === 'denied') && Date.now() - Number(at) < VALID_MS) return choice;
  } catch {
    // Storage is blocked: treat as not answered.
  }
  return null;
}

let state: State = { consent: read(), settingsOpen: false };
const listeners = new Set<() => void>();

function update(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// The answer given in one tab applies to the others.
window.addEventListener('storage', (event) => {
  if (event.key === KEY || event.key === null) update({ ...state, consent: read() });
});

export function setAnalyticsConsent(consent: 'granted' | 'denied') {
  try {
    localStorage.setItem(KEY, `${consent}:${Date.now()}`);
  } catch {
    // Private mode: the answer holds until the next load.
  }
  update({ consent, settingsOpen: false });
}

/** Shows the banner again so the visitor can change the answer. */
export function openAnalyticsSettings() {
  update({ ...state, settingsOpen: true });
}

export function useAnalyticsConsent(): State {
  return useSyncExternalStore(subscribe, () => state);
}
