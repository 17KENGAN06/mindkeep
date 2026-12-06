import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { nutritionApi } from '../../api/nutrition';
import { lastNKeysFrom, shiftDateKey, zonedTime } from '../../utils/date';
import { useAuth } from '../auth/useAuth';
import { useAccountToday } from '../time/useAccountToday';
import { hasStepAccess, readDaySteps, type DayRange } from './stepSource';

/**
 * Automatic step counting: opt-in per phone (off by default). While on, the phone's step
 * counts for today and the 6 days before are sent when the app opens or comes back to the
 * foreground. Nothing runs in the background.
 */
const ENABLED_KEY = 'mindkeep.steps.auto';
const SENT_KEY_PREFIX = 'mindkeep.steps.sent.';
const SYNC_DAYS = 7;
const MIN_INTERVAL_MS = 60_000;

let enabled = false;
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

void AsyncStorage.getItem(ENABLED_KEY)
  .then((value) => {
    enabled = value === '1';
  })
  .catch(() => undefined)
  .finally(() => {
    loaded = true;
    emit();
  });

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Turns automatic counting on/off for this phone (access must already be granted to turn on). */
export async function setStepAutoEnabled(next: boolean): Promise<void> {
  enabled = next;
  emit();
  try {
    await AsyncStorage.setItem(ENABLED_KEY, next ? '1' : '0');
  } catch {
    // Kept in memory for this run.
  }
}

export function useStepAutoEnabled(): { enabled: boolean; loaded: boolean } {
  const value = useSyncExternalStore(subscribe, () => enabled);
  const isLoaded = useSyncExternalStore(subscribe, () => loaded);
  return { enabled: value, loaded: isLoaded };
}

/** Account-zone day ranges: whole past days, and today up to now. */
function dayRanges(today: string, timeZone: string, now = new Date()): DayRange[] {
  return lastNKeysFrom(today, SYNC_DAYS).map((date) => {
    const start = zonedTime(date, 0, 0, timeZone);
    const nextStart = zonedTime(shiftDateKey(date, 1), 0, 0, timeZone);
    return { date, start, end: nextStart < now ? nextStart : now };
  });
}

type SentCounts = Record<string, number>;

async function readSent(userId: string): Promise<SentCounts> {
  try {
    const raw = await AsyncStorage.getItem(SENT_KEY_PREFIX + userId);
    return raw ? (JSON.parse(raw) as SentCounts) : {};
  } catch {
    return {};
  }
}

async function writeSent(userId: string, sent: SentCounts, keep: string[]): Promise<void> {
  const trimmed: SentCounts = {};
  for (const date of keep) if (sent[date] !== undefined) trimmed[date] = sent[date]!;
  try {
    await AsyncStorage.setItem(SENT_KEY_PREFIX + userId, JSON.stringify(trimmed));
  } catch {
    // Next sync sends the same counts again; the server keeps the larger value anyway.
  }
}

/**
 * Mounted once for a signed-in user. Returns `syncNow` for the toggle on the steps card.
 */
export function useStepAutoSync() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { today, timeZone } = useAccountToday();
  const { enabled: isEnabled } = useStepAutoEnabled();
  const running = useRef(false);
  const lastRun = useRef(0);
  const userId = user?.id;

  const syncNow = useCallback(
    async (force = false) => {
      if (!userId || !enabled || running.current) return;
      if (!force && Date.now() - lastRun.current < MIN_INTERVAL_MS) return;
      running.current = true;
      lastRun.current = Date.now();
      try {
        if (!(await hasStepAccess())) return;
        const ranges = dayRanges(today, timeZone);
        const counts = await readDaySteps(ranges);
        const sent = await readSent(userId);
        const changed = counts.filter((day) => day.count > 0 && day.count > (sent[day.date] ?? -1));
        if (changed.length === 0) return;
        await nutritionApi.syncDeviceSteps(changed);
        for (const day of changed) sent[day.date] = day.count;
        await writeSent(
          userId,
          sent,
          ranges.map((range) => range.date),
        );
        void queryClient.invalidateQueries({ queryKey: ['nutrition'] });
      } catch {
        // Offline or the source failed: try again on the next open.
      } finally {
        running.current = false;
      }
    },
    [queryClient, timeZone, today, userId],
  );

  useEffect(() => {
    if (!isEnabled) return;
    void syncNow(true);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncNow();
    });
    return () => subscription.remove();
  }, [isEnabled, syncNow]);

  return { syncNow };
}
