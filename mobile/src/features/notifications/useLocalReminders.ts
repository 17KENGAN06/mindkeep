import { useEffect, useRef, useState } from 'react';
import type { NotificationResponse } from 'expo-notifications';
import { AppState } from 'react-native';
import { useTranslation } from 'react-i18next';
import { userHasModule } from '../../config/appModules';
import { useAuth } from '../auth/useAuth';
import { useDiaryDay } from '../diary/useDiary';
import { dayIsFilled } from '../diary/dayIsFilled';
import { useNutritionPeriod, useWaterGlasses } from '../nutrition/useNutrition';
import { useTasksPeriod } from '../tasks/useDailyTasks';
import { useAccountToday } from '../time/useAccountToday';
import {
  clearShownWater,
  DEFAULT_REMINDER_SETTINGS,
  DRINK_ACTION,
  loadReminderSettings,
  saveReminderSettings,
  scheduleReminders,
  type ReminderSettings,
} from './localReminders';
import { requestFocusScreen } from '../focus/focusContext';
import { getNotifications } from './notificationsModule';
import { useDrinkFromReminder } from './useDrinkFromReminder';
import { useReminderDevice } from './useReminderDevice';

/** A glass logged this recently makes the next water reminder pointless (same as on the server). */
const WATER_QUIET_MS = 30 * 60_000;

// Fixed for the app's lifetime, so picking the hook once keeps the hook order stable.
const useLastResponse: () => NotificationResponse | null | undefined =
  getNotifications()?.useLastNotificationResponse ?? (() => null);

// One shared copy of the settings, so Settings and the scheduler see the same values.
let current: ReminderSettings | null = null;
let loading: Promise<ReminderSettings> | null = null;
const listeners = new Set<(settings: ReminderSettings) => void>();

function publish(next: ReminderSettings) {
  current = next;
  listeners.forEach((listener) => listener(next));
}

export async function updateReminderSettings(patch: Partial<ReminderSettings>): Promise<ReminderSettings> {
  const base = current ?? (await loadReminderSettings());
  const next = { ...base, ...patch };
  publish(next);
  await saveReminderSettings(next);
  return next;
}

/** Reminder settings (null while loading from storage). */
export function useReminderSettings(): ReminderSettings | null {
  const [settings, setSettings] = useState<ReminderSettings | null>(current);
  useEffect(() => {
    listeners.add(setSettings);
    if (!current) {
      loading ??= loadReminderSettings();
      void loading.then((loaded) => {
        if (!current) publish(loaded);
        else setSettings(current);
      });
    }
    return () => {
      listeners.delete(setSettings);
    };
  }, []);
  return settings;
}

export type ReminderTarget = 'ReviewInbox' | 'TasksHome' | 'Diary' | 'Fuel';

const rebuildListeners = new Set<() => void>();

/** Rebuild the phone's schedule now (after the system permission was given). */
export function rebuildReminders(): void {
  rebuildListeners.forEach((listener) => listener());
}

/**
 * Keeps the on-device schedule in step with the account's important tasks (this month and the
 * next, enough for the 30-day horizon) and with the water and diary reminders switched on on this
 * phone, and opens the right section when a reminder is tapped.
 * Reviews are not scheduled: they stay in the in-app bell. Mount once inside the signed-in app.
 */
export function useLocalReminderSync(onOpen: (target: ReminderTarget, date?: string) => void) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const settings = useReminderSettings();
  const { today, timeZone, year, month } = useAccountToday();
  const withTasks = userHasModule(user, 'tasks');
  const wanted = withTasks && Boolean(settings?.enabled);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const thisMonthTasks = useTasksPeriod(year, month, wanted);
  const nextMonthTasks = useTasksPeriod(nextYear, nextMonth, wanted);

  const withDiary = userHasModule(user, 'notes');
  const withWater = userHasModule(user, 'nutrition');
  const { data: device } = useReminderDevice(withDiary || withWater);
  const diaryTime = withDiary && device?.device.diary ? device.schedule.diaryAt : null;
  const waterOn = withWater && Boolean(device?.device.water);
  const nutrition = useNutritionPeriod(year, month, waterOn);
  const glasses = useWaterGlasses(
    today,
    nutrition.data?.water.find((row) => row.date === today)?.glasses ?? 0,
  );
  const goalMet = glasses >= (nutrition.data?.settings.waterGoal ?? 8);
  // A glass added while the app is open puts the next reminder off for a while.
  const [quietUntil, setQuietUntil] = useState(0);
  const lastGlasses = useRef<{ day: string; glasses: number } | null>(null);
  const counted = nutrition.data !== undefined;
  useEffect(() => {
    if (!counted) return;
    const last = lastGlasses.current;
    if (last?.day === today && glasses > last.glasses) setQuietUntil(Date.now() + WATER_QUIET_MS);
    lastGlasses.current = { day: today, glasses };
  }, [counted, today, glasses]);
  const diaryDay = useDiaryDay(today, diaryTime !== null);
  const todayFilled = dayIsFilled(diaryDay.data?.day ?? null);

  // Permission can change outside the app, and the days ahead move on: rebuild on every return.
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((value) => value + 1);
    void clearShownWater().catch(() => undefined);
    rebuildListeners.add(bump);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      bump();
      void clearShownWater().catch(() => undefined);
    });
    return () => {
      rebuildListeners.delete(bump);
      subscription.remove();
    };
  }, []);

  const ready =
    settings !== null &&
    (!wanted || (thisMonthTasks.data && nextMonthTasks.data)) &&
    (!(withDiary || withWater) || device !== undefined) &&
    (!waterOn || counted) &&
    (diaryTime === null || !diaryDay.isLoading);
  const schedule = device?.schedule;
  useEffect(() => {
    if (!ready || !settings) return;
    // Small delay: several queries often settle at once after a refresh.
    const timer = setTimeout(() => {
      void scheduleReminders({
        settings,
        timeZone,
        tasks: wanted
          ? [...(thisMonthTasks.data?.tasks ?? []), ...(nextMonthTasks.data?.tasks ?? [])]
          : [],
        diary: diaryTime ? { time: diaryTime, todayFilled } : null,
        water: waterOn && schedule ? { schedule, goalMet, quietUntil } : null,
        t,
      }).catch(() => undefined);
    }, 400);
    return () => clearTimeout(timer);
  }, [
    ready,
    settings,
    timeZone,
    wanted,
    thisMonthTasks.data,
    nextMonthTasks.data,
    diaryTime,
    todayFilled,
    waterOn,
    schedule,
    goalMet,
    quietUntil,
    today,
    version,
    t,
    i18n.language,
  ]);

  // Tapped reminder (also the one that launched the app).
  const lastResponse = useLastResponse();
  const handled = useRef<string | null>(null);
  const openRef = useRef(onOpen);
  openRef.current = onOpen;
  const drink = useDrinkFromReminder(today);
  useEffect(() => {
    if (!lastResponse) return;
    // The timer's signals reuse their identifiers, so the time tells them apart.
    const id = `${lastResponse.notification.request.identifier} ${lastResponse.notification.date}`;
    if (handled.current === id) return;
    handled.current = id;
    const data = lastResponse.notification.request.content.data;
    if (data?.target === 'Focus') {
      requestFocusScreen();
      return;
    }
    const date = typeof data?.date === 'string' ? data.date : undefined;
    if (data?.target === 'Water') {
      if (lastResponse.actionIdentifier === DRINK_ACTION) void drink(id, date).catch(() => undefined);
      openRef.current('Fuel');
      return;
    }
    openRef.current(
      data?.target === 'TasksHome' || data?.target === 'Diary' ? data.target : 'ReviewInbox',
      date,
    );
  }, [lastResponse, drink]);
}

export { DEFAULT_REMINDER_SETTINGS };
