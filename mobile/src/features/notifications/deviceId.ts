import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'mk_device_id';
let pending: Promise<string> | null = null;

async function load(): Promise<string> {
  const saved = await AsyncStorage.getItem(KEY).catch(() => null);
  if (saved && /^[A-Za-z0-9-]{8,64}$/.test(saved)) return saved;
  // Only tells one device of the account from another, so it need not be secret.
  const id = `app-${Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`;
  await AsyncStorage.setItem(KEY, id).catch(() => undefined);
  return id;
}

/** Random id of this phone: reminders are switched on for it, not for the whole account. */
export function getDeviceId(): Promise<string> {
  pending ??= load();
  return pending;
}
