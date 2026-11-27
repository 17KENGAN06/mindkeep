import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

/**
 * Asks for an App Store / Google Play rating with the system dialog, at a good moment only:
 * right after the person ticks a task or a habit, once they have done that on several different
 * days. Never more than once every 120 days from our side; the system limits it further
 * (Apple shows the dialog at most 3 times a year and may skip it).
 */
const KEY = 'mindkeep.storeReview.v1';
const DAYS_NEEDED = 3;
const ASK_EVERY_MS = 120 * 24 * 60 * 60 * 1000;
const DELAY_MS = 1200;

type State = { days: string[]; askedAt: number | null };

async function read(): Promise<State> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<State>;
      return {
        days: Array.isArray(parsed.days) ? parsed.days.slice(-10) : [],
        askedAt: typeof parsed.askedAt === 'number' ? parsed.askedAt : null,
      };
    }
  } catch {
    // Broken or missing value: start over.
  }
  return { days: [], askedAt: null };
}

function localDay(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

let running = false;

/** Call after something went well (a task or habit ticked). Safe to call often. */
export function noteGoodMoment(): void {
  if (running) return;
  running = true;
  void (async () => {
    try {
      const state = await read();
      const today = localDay();
      if (!state.days.includes(today)) state.days.push(today);
      const due =
        state.days.length >= DAYS_NEEDED &&
        (state.askedAt === null || Date.now() - state.askedAt > ASK_EVERY_MS);
      if (due && (await StoreReview.hasAction())) {
        state.askedAt = Date.now();
        await AsyncStorage.setItem(KEY, JSON.stringify(state));
        // Let the tick animation finish before the system dialog appears.
        await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
        await StoreReview.requestReview();
        return;
      }
      await AsyncStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // A rating prompt must never break ticking a task.
    } finally {
      running = false;
    }
  })();
}
