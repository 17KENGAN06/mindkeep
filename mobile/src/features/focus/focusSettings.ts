import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/** What was chosen last time on this phone, and which timer was started here. */
const KEY = 'mk_focus';
export const FREE_MIN = 1;
export const FREE_MAX = 600;
const FREE_MAX_PARTS = 30;
/** A task allows no more. */
const TASK_MAX_PARTS = 8;

/** Minutes of work between two rests, roughly: the parts of one timer are equally long. */
export const STRETCHES = [20, 30] as const;
export type Stretch = (typeof STRETCHES)[number];

export type FocusSettings = {
  minutes: number;
  breaks: boolean;
  stretch: Stretch;
  sound: boolean;
  /** Timer last touched on this phone (focusKey): only this phone rings for it. */
  own: string | null;
};

let settings: FocusSettings = { minutes: 30, breaks: true, stretch: 30, sound: true, own: null };
const listeners = new Set<() => void>();

function publish(next: FocusSettings) {
  settings = next;
  listeners.forEach((listener) => listener());
}

/** Read once, before the first timer is shown. */
export const focusSettingsReady: Promise<void> = AsyncStorage.getItem(KEY)
  .then((raw) => {
    const saved = JSON.parse(raw ?? 'null') as Partial<FocusSettings> | null;
    if (!saved) return;
    const minutes = Number(saved.minutes);
    publish({
      minutes:
        Number.isInteger(minutes) && minutes >= FREE_MIN && minutes <= FREE_MAX
          ? minutes
          : settings.minutes,
      breaks: saved.breaks !== false,
      stretch: STRETCHES.find((value) => value === saved.stretch) ?? settings.stretch,
      sound: saved.sound !== false,
      own: typeof saved.own === 'string' ? saved.own : null,
    });
  })
  .catch(() => undefined);

export function saveFocusSettings(change: Partial<FocusSettings>): void {
  publish({ ...settings, ...change });
  void AsyncStorage.setItem(KEY, JSON.stringify(settings)).catch(() => undefined);
}

export function readFocusSettings(): FocusSettings {
  return settings;
}

export function useFocusSettings(): FocusSettings {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, readFocusSettings);
}

export type PartsOption = { stretch: Stretch; parts: number };

/** Ways to divide the time, e.g. 60 min = 3 × 20 or 2 × 30. Where both come out equal, one is left. */
export function partsOptions(minutes: number, forTask = false): PartsOption[] {
  const max = forTask ? TASK_MAX_PARTS : FREE_MAX_PARTS;
  const options = STRETCHES.map((stretch) => ({
    stretch,
    parts: Math.min(max, Math.max(2, Math.round(minutes / stretch))),
  }));
  return options.filter(
    (option, index) => !options.slice(index + 1).some((other) => other.parts === option.parts),
  );
}

/** The option closest to the way the person worked last time. */
export function preferredOption(options: PartsOption[], stretch: Stretch): PartsOption {
  return options.find((option) => option.stretch === stretch) ?? options[options.length - 1]!;
}
