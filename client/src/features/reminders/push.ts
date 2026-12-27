import type { ReminderDevicePayload } from '@/api/reminderDevice';

export type NotificationAccess = NotificationPermission | 'unsupported';

export function notificationAccess(): NotificationAccess {
  return 'Notification' in window ? Notification.permission : 'unsupported';
}

export async function askNotificationAccess(): Promise<NotificationAccess> {
  if (notificationAccess() !== 'default') return notificationAccess();
  try {
    return await Notification.requestPermission();
  } catch {
    return notificationAccess();
  }
}

/** Can this browser be reached with the site closed (now, or after the person allows it)? */
export function pushPossible(pushKey: string | null): boolean {
  const access = notificationAccess();
  return (
    Boolean(pushKey) &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    (access === 'granted' || access === 'default')
  );
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

function sameKey(current: ArrayBuffer | null | undefined, wanted: Uint8Array): boolean {
  if (!current) return false;
  const bytes = new Uint8Array(current);
  return bytes.length === wanted.length && bytes.every((byte, index) => byte === wanted[index]);
}

/** This browser's push address, created when needed; null where push is impossible or refused. */
export async function subscribeToPush(
  pushKey: string | null,
): Promise<ReminderDevicePayload['push']> {
  if (!pushKey || notificationAccess() !== 'granted') return null;
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  try {
    await navigator.serviceWorker.register('/sw.js');
    const registration = await navigator.serviceWorker.ready;
    const key = keyBytes(pushKey);
    let subscription = await registration.pushManager.getSubscription();
    if (subscription && !sameKey(subscription.options.applicationServerKey, key)) {
      await subscription.unsubscribe();
      subscription = null;
    }
    subscription ??= await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: key,
    });
    const { endpoint, keys } = subscription.toJSON();
    return endpoint && keys?.p256dh && keys.auth
      ? { endpoint, p256dh: keys.p256dh, auth: keys.auth }
      : null;
  } catch {
    // Push services are blocked or offline: reminders still show in an open tab.
    return null;
  }
}

export async function unsubscribeFromPush(): Promise<void> {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    const subscription = await registration?.pushManager?.getSubscription();
    await subscription?.unsubscribe();
  } catch {
    // The server already forgot the address.
  }
}

/** System notification from a tab the person is not looking at; works on Android too. */
export async function showHiddenNotification(input: {
  title: string;
  body: string;
  tag: string;
  url: string;
}): Promise<void> {
  if (document.visibilityState === 'visible' && document.hasFocus()) return;
  if (notificationAccess() !== 'granted') return;
  try {
    if (!('serviceWorker' in navigator)) throw new Error('no worker');
    await navigator.serviceWorker.register('/sw.js');
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification(input.title, {
      body: input.body,
      icon: '/favicon.png',
      tag: input.tag,
      // Stays until the person reacts.
      requireInteraction: true,
      data: { url: input.url },
    });
  } catch {
    showPageNotification({ ...input, onOpen: () => undefined });
  }
}

/** System pop-up from an open but hidden tab, for browsers without push. */
export function showPageNotification(input: {
  title: string;
  body: string;
  tag: string;
  onOpen: () => void;
}): void {
  if (notificationAccess() !== 'granted') return;
  try {
    const notification = new Notification(input.title, {
      body: input.body,
      icon: '/favicon.png',
      tag: input.tag,
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
      input.onOpen();
    };
  } catch {
    // Chrome on Android has no page notifications: the card on the page still asks.
  }
}
