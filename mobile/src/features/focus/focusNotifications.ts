import { Platform } from 'react-native';
import type { TFunction } from 'i18next';
import { getPermissionState } from '../notifications/localReminders';
import { FOCUS_NOTIFICATION_PREFIX, getNotifications } from '../notifications/notificationsModule';
import type { FocusEvent, FocusSignal } from './focusPhases';

/** Android ties the sound to the channel, so every sound has its own. */
const SOUNDS: Record<FocusSignal, 'focus_work' | 'focus_rest' | 'focus_next'> = {
  rest: 'focus_work',
  timeUp: 'focus_work',
  finished: 'focus_work',
  back: 'focus_rest',
  next: 'focus_next',
};
const SILENT = 'focus_silent';

async function ensureChannels(t: TFunction): Promise<void> {
  const Notifications = getNotifications();
  if (Platform.OS !== 'android' || !Notifications) return;
  const name = t('focus.channel');
  const channels: [string, string][] = [
    ['focus_work', name],
    ['focus_rest', `${name}: ${t('focus.restOver')}`],
    ['focus_next', `${name}: ${t('focus.signal.next')}`],
  ];
  for (const [id, label] of channels) {
    await Notifications.setNotificationChannelAsync(id, {
      name: label,
      importance: Notifications.AndroidImportance.HIGH,
      sound: `${id}.wav`,
      vibrationPattern: [0, 250, 150, 250],
      lightColor: '#8fe6c0',
    });
  }
  await Notifications.setNotificationChannelAsync(SILENT, {
    name: `${name} 🔇`,
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: null,
    lightColor: '#8fe6c0',
  });
}

// One change at a time, so an older schedule never lands after a newer one.
let queue: Promise<unknown> = Promise.resolve();

/** Replaces the timer's signals in the phone's schedule; an empty list only clears them. */
export function scheduleFocusSignals(
  events: FocusEvent[],
  title: string,
  sound: boolean,
  t: TFunction,
): void {
  const run = async () => {
    const Notifications = getNotifications();
    if (!Notifications) return;
    const planned = await Notifications.getAllScheduledNotificationsAsync();
    for (const { identifier } of planned) {
      if (identifier.startsWith(FOCUS_NOTIFICATION_PREFIX)) {
        await Notifications.cancelScheduledNotificationAsync(identifier);
      }
    }
    if (events.length === 0 || (await getPermissionState()) !== 'granted') return;
    await ensureChannels(t);
    for (const [index, event] of events.entries()) {
      if (event.at <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: `${FOCUS_NOTIFICATION_PREFIX}${index}`,
        content: {
          title: t(`focus.signal.${event.signal}`),
          body: title,
          sound: sound ? `${SOUNDS[event.signal]}.wav` : false,
          data: { target: 'Focus' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(event.at),
          channelId: sound ? SOUNDS[event.signal] : SILENT,
        },
      });
    }
  };
  queue = queue.then(run).catch(() => undefined);
}

/** The app is open: signals still lying in the phone's list are old news, and stop ringing. */
export async function clearShownFocusSignals(): Promise<void> {
  const Notifications = getNotifications();
  if (!Notifications) return;
  const shown = await Notifications.getPresentedNotificationsAsync();
  for (const { request } of shown) {
    if (request.identifier.startsWith(FOCUS_NOTIFICATION_PREFIX)) {
      await Notifications.dismissNotificationAsync(request.identifier);
    }
  }
}
