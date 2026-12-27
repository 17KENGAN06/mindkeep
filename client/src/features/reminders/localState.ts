const DEVICE_KEY = 'mk_device_id';
const SOUND_KEY = 'mk_reminder_sound';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode: the choice lives until the page is closed.
  }
}

let deviceId: string | null = null;

/** Random id of this browser: reminders are switched on for it, not for the whole account. */
export function getDeviceId(): string {
  deviceId ??= read(DEVICE_KEY);
  if (!deviceId || !/^[A-Za-z0-9-]{8,64}$/.test(deviceId)) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    deviceId = `web-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
    write(DEVICE_KEY, deviceId);
  }
  return deviceId;
}

let sound: boolean | null = null;

export function soundIsOn(): boolean {
  sound ??= read(SOUND_KEY) !== 'off';
  return sound;
}

export function setSoundOn(on: boolean): void {
  sound = on;
  write(SOUND_KEY, on ? 'on' : 'off');
}

const FOCUS_KEY = 'mk_focus_signals';

/** Notifications of the task timer: on unless switched off in this browser. */
export function focusSignalsWanted(): boolean {
  return read(FOCUS_KEY) !== 'off';
}

export function setFocusSignalsWanted(on: boolean): void {
  write(FOCUS_KEY, on ? 'on' : 'off');
}

const offerKey = (userId: string) => `mk_reminder_offer:${userId}`;

const backOfferKey = (userId: string) => `mk_back_offer:${userId}`;

/** The question is asked once in a browser, whatever happens to the answer on the server. */
export function offerAnswered(userId: string): boolean {
  return read(offerKey(userId)) !== null;
}

/** The come-back reminder is newer: those who answered about the others are asked once more. */
export function backOfferAnswered(userId: string): boolean {
  return read(backOfferKey(userId)) !== null;
}

export function rememberOfferAnswer(userId: string): void {
  write(offerKey(userId), '1');
  write(backOfferKey(userId), '1');
}

/** The diary reminder already worked in this browser before it became a per-device switch. */
export function hadDiaryReminder(userId: string): boolean {
  return read(`mk_diary_reminder:${userId}`) !== null;
}

/** What this browser did with the water reminders: the last slot answered and the last glass. */
export type WaterMemory = { slot: string; loggedAt: number };

const waterKey = (userId: string) => `mk_water_reminder:${userId}`;

export function readWaterMemory(userId: string): WaterMemory {
  try {
    const saved = JSON.parse(read(waterKey(userId)) ?? 'null') as Partial<WaterMemory> | null;
    return { slot: saved?.slot ?? '', loggedAt: saved?.loggedAt ?? 0 };
  } catch {
    return { slot: '', loggedAt: 0 };
  }
}

export function writeWaterMemory(userId: string, patch: Partial<WaterMemory>): WaterMemory {
  const next = { ...readWaterMemory(userId), ...patch };
  write(waterKey(userId), JSON.stringify(next));
  return next;
}
