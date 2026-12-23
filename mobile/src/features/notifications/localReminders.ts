import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PermissionStatus } from 'expo-notifications';
import { Platform } from 'react-native';
import type { TFunction } from 'i18next';
import type { DailyTask } from '../../types/dailyTask';
import type { ReminderKind } from '../../api/reminderDevice';
import { dateKeyInZone, isoToDateKey, shiftDateKey, zonedTime } from '../../utils/date';
import { FOCUS_NOTIFICATION_PREFIX, getNotifications } from './notificationsModule';
import { planWater, type WaterSchedule } from './waterPlan';

/**
 * On-device reminders (no server push yet): tasks marked important (the day before and/or on the
 * day, at the chosen time) and, when switched on on this phone, water during the day and the
 * diary's evening question. Reviews never come as phone notifications; they live in the in-app bell. Rebuilt from fresh data every time the app
 * is opened or the data changes.
 */

const SETTINGS_KEY = 'mk_local_reminders';
const CHANNEL_ID = 'reminders';
/** Days ahead to schedule; iOS keeps at most 64 pending notifications. */
const HORIZON_DAYS = 30;
/** Evenings ahead with a diary reminder; opening the app moves the window on. */
const DIARY_DAYS = 14;
/** iOS keeps 64 pending notifications; ten of them are left to the task timer. */
const MAX_PENDING = 54;
/** With water switched on the others look less far ahead, so water has room for some days. */
const WITH_WATER = { tasks: 20, diary: 10 };
/** Android ties the sound to the channel, so every sound has its own. */
const CHIME_CHANNELS = { water: 'reminders_water', diary: 'reminders_diary' } as const;
const SILENT_CHANNEL = 'reminders_silent';
const WATER_CATEGORY = 'water';
/** The "+1 glass" button on a water notification. */
export const DRINK_ACTION = 'drink';

export type ReminderSettings = {
  enabled: boolean;
  hour: number;
  minute: number;
  /** Heads-up the day before an important task. */
  dayBefore: boolean;
  /** Reminder on the task's own day. */
  onTheDay: boolean;
  /** The in-app "turn on reminders?" prompt was answered (either way). */
  asked: boolean;
  /** Soft sound of the water and diary reminders. */
  chime: boolean;
};

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: false,
  hour: 9,
  minute: 0,
  dayBefore: true,
  onTheDay: true,
  asked: false,
  chime: true,
};

export async function loadReminderSettings(): Promise<ReminderSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return raw
      ? { ...DEFAULT_REMINDER_SETTINGS, ...(JSON.parse(raw) as Partial<ReminderSettings>) }
      : DEFAULT_REMINDER_SETTINGS;
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}

export async function saveReminderSettings(settings: ReminderSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

/** Show reminders as banners even while the app is open. Call once at startup. */
export function configureNotificationHandler(): void {
  getNotifications()?.setNotificationHandler({
    // The open app rings for the timer by itself.
    handleNotification: async ({ request }) => ({
      shouldShowBanner: !request.identifier.startsWith(FOCUS_NOTIFICATION_PREFIX),
      shouldShowList: !request.identifier.startsWith(FOCUS_NOTIFICATION_PREFIX),
      shouldPlaySound: ['Water', 'Diary'].includes(String(request.content.data?.target)),
      shouldSetBadge: false,
    }),
  });
}

async function ensureChannel(name: string): Promise<void> {
  const Notifications = getNotifications();
  if (Platform.OS !== 'android' || !Notifications) return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name,
    importance: Notifications.AndroidImportance.DEFAULT,
    lightColor: '#8fe6c0',
  });
}

export type PermissionState = 'granted' | 'denied' | 'undetermined';

// Same values as expo-notifications' PermissionStatus enum, without loading the module.
function toState(status: PermissionStatus): PermissionState {
  if (status === 'granted') return 'granted';
  if (status === 'denied') return 'denied';
  return 'undetermined';
}

export async function getPermissionState(): Promise<PermissionState> {
  const Notifications = getNotifications();
  if (!Notifications) return 'denied';
  return toState((await Notifications.getPermissionsAsync()).status);
}

/** Asks the system once; on Android 13+ the channel must exist before the prompt appears. */
export async function requestPermission(channelName: string): Promise<PermissionState> {
  const Notifications = getNotifications();
  if (!Notifications) return 'denied';
  await ensureChannel(channelName);
  const current = await Notifications.getPermissionsAsync();
  if (current.status === Notifications.PermissionStatus.GRANTED) return 'granted';
  if (!current.canAskAgain) return 'denied';
  return toState((await Notifications.requestPermissionsAsync()).status);
}

/** Everything, the timer's signals too (sign-out). */
export async function cancelReminders(): Promise<void> {
  await getNotifications()?.cancelAllScheduledNotificationsAsync();
}

/** Up to 1.2.x this phone took the diary reminder from the account: is one waiting here? */
export async function diaryIsScheduled(): Promise<boolean> {
  const planned = (await getNotifications()?.getAllScheduledNotificationsAsync()) ?? [];
  return planned.some(({ content }) => content.data?.target === 'Diary');
}

/** The app is open: water reminders still lying in the phone's list are old news. */
export async function clearShownWater(): Promise<void> {
  const Notifications = getNotifications();
  if (!Notifications) return;
  for (const { request } of await Notifications.getPresentedNotificationsAsync()) {
    if (request.content.data?.target === 'Water') {
      await Notifications.dismissNotificationAsync(request.identifier);
    }
  }
}

type ScheduleInput = {
  settings: ReminderSettings;
  timeZone: string;
  /** Tasks of the coming weeks; only important, unfinished ones are used. */
  tasks: DailyTask[];
  /** Evening diary reminder; null = off. */
  diary: { time: string; todayFilled: boolean } | null;
  /** Water during the day; null = off. */
  water: { schedule: WaterSchedule; goalMet: boolean; quietUntil: number } | null;
  t: TFunction;
};

function listTitles(titles: string[]): string {
  const shown = titles.slice(0, 3).join(', ');
  return titles.length > 3 ? `${shown}…` : shown;
}

// One rebuild at a time: two at once would both clear the list first and then fill it twice.
let queue: Promise<unknown> = Promise.resolve();

export function scheduleReminders(input: ScheduleInput): Promise<number> {
  const run = queue.then(() => rebuild(input));
  queue = run.catch(() => undefined);
  return run;
}

async function rebuild(input: ScheduleInput): Promise<number> {
  const { settings, timeZone, t } = input;
  const Notifications = getNotifications();
  if (!Notifications) return 0;
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (identifier.startsWith(FOCUS_NOTIFICATION_PREFIX)) continue;
    await Notifications.cancelScheduledNotificationAsync(identifier);
  }
  const withTasks = settings.enabled && (settings.dayBefore || settings.onTheDay);
  if ((!withTasks && !input.diary && !input.water) || (await getPermissionState()) !== 'granted') return 0;
  await ensureChannel(t('notifications.push.channel'));
  let pending = 0;
  if (input.diary || input.water) await ensureChimes(t);
  if (input.diary) {
    const days = input.water ? WITH_WATER.diary : DIARY_DAYS;
    pending += await scheduleDiary(input.diary, days, settings.chime, timeZone, t);
  }
  if (withTasks) pending += await scheduleTasks(input, input.water ? WITH_WATER.tasks : 40);
  // Whatever is left goes to water: usually about a week ahead.
  if (input.water) {
    pending += await scheduleWater(input.water, MAX_PENDING - pending, settings.chime, timeZone, t);
  }
  return pending;
}

async function scheduleTasks({ settings, timeZone, tasks, t }: ScheduleInput, limit: number): Promise<number> {
  const Notifications = getNotifications();
  if (!Notifications) return 0;
  const now = new Date();
  const todayKey = dateKeyInZone(now, timeZone);
  const lastKey = shiftDateKey(todayKey, HORIZON_DAYS);
  const at = (key: string) => zonedTime(key, settings.hour, settings.minute, timeZone);
  const isAhead = (when: Date) => when.getTime() > now.getTime() + 30_000;

  // One notification per firing day: that day's important tasks and/or tomorrow's.
  const fireDays = new Map<string, { today: string[]; tomorrow: string[] }>();
  const fireDay = (key: string) => {
    let entry = fireDays.get(key);
    if (!entry) {
      entry = { today: [], tomorrow: [] };
      fireDays.set(key, entry);
    }
    return entry;
  };
  const seen = new Set<string>();
  for (const task of tasks) {
    if (!task.important || task.completed || seen.has(task.id)) continue;
    seen.add(task.id);
    const key = isoToDateKey(task.date);
    if (key < todayKey || key > lastKey) continue;
    if (settings.onTheDay) fireDay(key).today.push(task.title);
    if (settings.dayBefore) fireDay(shiftDateKey(key, -1)).tomorrow.push(task.title);
  }

  let scheduled = 0;
  for (const [key, day] of [...fireDays.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const when = at(key);
    if (!isAhead(when)) continue;
    const lines = [
      day.today.length
        ? `${t('notifications.push.todayLine', { count: day.today.length })} — ${listTitles(day.today)}`
        : null,
      day.tomorrow.length
        ? `${t('notifications.push.tomorrowLine', { count: day.tomorrow.length })} — ${listTitles(day.tomorrow)}`
        : null,
    ].filter((line): line is string => line !== null);
    if (lines.length === 0) continue;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: day.today.length
          ? t('notifications.push.todayTitle')
          : t('notifications.push.tomorrowTitle'),
        body: lines.join('\n'),
        // Tapping opens Tasks on the day the reminder is about (today's tasks first).
        data: { target: 'TasksHome', date: day.today.length ? key : shiftDateKey(key, 1) },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: CHANNEL_ID },
    });
    scheduled += 1;
    if (scheduled >= limit) break;
  }

  return scheduled;
}

/** Channels with the soft sounds (Android) and the button under a water reminder. */
async function ensureChimes(t: TFunction): Promise<void> {
  const Notifications = getNotifications();
  if (!Notifications) return;
  await Notifications.setNotificationCategoryAsync(WATER_CATEGORY, [
    {
      identifier: DRINK_ACTION,
      buttonTitle: t('reminders.water.drink'),
      // The glass is saved by the app itself, so it has to open.
      options: { opensAppToForeground: true },
    },
  ]);
  if (Platform.OS !== 'android') return;
  for (const kind of ['water', 'diary'] as const) {
    await Notifications.setNotificationChannelAsync(CHIME_CHANNELS[kind], {
      name: t(`reminders.${kind}.title`),
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: `reminder_${kind}.wav`,
      lightColor: '#8fe6c0',
    });
  }
  await Notifications.setNotificationChannelAsync(SILENT_CHANNEL, {
    name: `${t('notifications.push.channel')} 🔇`,
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: null,
    lightColor: '#8fe6c0',
  });
}

const chimeOf = (kind: ReminderKind, chime: boolean) => ({
  sound: chime ? `reminder_${kind}.wav` : (false as const),
  channelId: chime ? CHIME_CHANNELS[kind] : SILENT_CHANNEL,
});

async function scheduleWater(
  water: NonNullable<ScheduleInput['water']>,
  limit: number,
  chime: boolean,
  timeZone: string,
  t: TFunction,
): Promise<number> {
  const Notifications = getNotifications();
  if (!Notifications) return 0;
  const { sound, channelId } = chimeOf('water', chime);
  const plan = planWater({ ...water, timeZone, now: Date.now(), limit });
  for (const { key, when } of plan) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: t('reminders.water.question'),
        body: t('reminders.water.body'),
        sound,
        categoryIdentifier: WATER_CATEGORY,
        data: { target: 'Water', date: key },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId },
    });
  }
  return plan.length;
}

/** "How was your day?" on each of the next evenings; today is skipped once the day is filled in. */
async function scheduleDiary(
  diary: { time: string; todayFilled: boolean },
  days: number,
  chime: boolean,
  timeZone: string,
  t: TFunction,
): Promise<number> {
  const Notifications = getNotifications();
  const [hour, minute] = diary.time.split(':').map(Number);
  if (!Notifications || !Number.isInteger(hour) || !Number.isInteger(minute)) return 0;
  const { sound, channelId } = chimeOf('diary', chime);
  let scheduled = 0;
  const now = new Date();
  const todayKey = dateKeyInZone(now, timeZone);
  for (let day = diary.todayFilled ? 1 : 0; day < days; day += 1) {
    const key = shiftDateKey(todayKey, day);
    const when = zonedTime(key, hour!, minute!, timeZone);
    if (when.getTime() <= now.getTime() + 30_000) continue;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: t('diary.reminder.question'),
        body: t('diary.reminder.body'),
        sound,
        data: { target: 'Diary', date: key },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId },
    });
    scheduled += 1;
  }
  return scheduled;
}
