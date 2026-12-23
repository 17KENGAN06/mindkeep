import { useEffect, useRef, useState } from 'react';
import type { NotificationResponse } from 'expo-notifications';
import { AppState } from 'react-native';
import { useTranslation } from 'react-i18next';
import { userHasModule } from '../../config/appModules';
import { useAuth } from '../auth/useAuth';
import { useDiaryDay } from '../diary/useDiary';
import { dayIsFilled, useDiaryReminder } from '../diary/useDiaryReminder';
import { useTasksPeriod } from '../tasks/useDailyTasks';
import { useAccountToday } from '../time/useAccountToday';
import {
  DEFAULT_REMINDER_SETTINGS,
  loadReminderSettings,
  saveReminderSettings,
  scheduleReminders,
  type ReminderSettings,
} from './localReminders';
import { requestFocusScreen } from '../focus/focusContext';
import { getNotifications } from './notificationsModule';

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

export type ReminderTarget = 'ReviewInbox' | 'TasksHome' | 'Diary';

const rebuildListeners = new Set<() => void>();

/** Rebuild the phone's schedule now (after the system permission was given). */
export function rebuildReminders(): void {
  rebuildListeners.forEach((listener) => listener());
}

/**
 * Keeps the on-device schedule in step with the account's important tasks (this month and the
 * next, enough for the 30-day horizon) and the diary's evening reminder, and opens the right section when a reminder is tapped.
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
  const diaryReminder = useDiaryReminder(withDiary);
  const diaryTime = withDiary ? (diaryReminder.data?.time ?? null) : null;
  const diaryDay = useDiaryDay(today, diaryTime !== null);
  const todayFilled = dayIsFilled(diaryDay.data?.day ?? null);

  // Permission can change outside the app, and the days ahead move on: rebuild on every return.
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((value) => value + 1);
    rebuildListeners.add(bump);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') bump();
    });
    return () => {
      rebuildListeners.delete(bump);
      subscription.remove();
    };
  }, []);

  const ready =
    settings !== null &&
    (!wanted || (thisMonthTasks.data && nextMonthTasks.data)) &&
    (!withDiary || diaryReminder.data !== undefined) &&
    (diaryTime === null || !diaryDay.isLoading);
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
    openRef.current(
      data?.target === 'TasksHome' || data?.target === 'Diary' ? data.target : 'ReviewInbox',
      date,
    );
  }, [lastResponse]);
}

export { DEFAULT_REMINDER_SETTINGS };
