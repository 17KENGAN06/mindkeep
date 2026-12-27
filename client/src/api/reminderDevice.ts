import { apiClient } from '@/api/client';

export type ReminderKind = 'water' | 'diary' | 'back' | 'focus';

export type ReminderSchedule = {
  diaryAt: string;
  waterFrom: string;
  waterTo: string;
  /** Minutes between two water reminders. */
  waterEvery: number;
};

export type ReminderDeviceState = {
  /** When to remind: one for the account. */
  schedule: ReminderSchedule;
  /** What is switched on in this browser; known = it already answered. */
  device: {
    known: boolean;
    water: boolean;
    diary: boolean;
    /** Call back after some days without a visit; null = not asked in this browser yet. */
    back: boolean | null;
    focus: boolean;
    push: boolean;
  };
  /** Switched on on another device. */
  elsewhere: { water: boolean; diary: boolean };
  /** Key for browser push; null = reminders show only while MindKeep is open. */
  pushKey: string | null;
};

export type ReminderDevicePayload = {
  kind?: 'web';
  water?: boolean;
  diary?: boolean;
  back?: boolean;
  /** Task timer: a part or a rest is over. */
  focus?: boolean;
  push?: { endpoint: string; p256dh: string; auth: string } | null;
};

const path = (deviceId: string) => `/api/reminder-devices/${deviceId}`;

export const reminderDeviceApi = {
  get: (deviceId: string) => apiClient.get<ReminderDeviceState>(path(deviceId)),
  update: (deviceId: string, payload: ReminderDevicePayload) =>
    apiClient.put<ReminderDeviceState>(path(deviceId), payload),
  updateSchedule: (deviceId: string, payload: Partial<ReminderSchedule>) =>
    apiClient.put<ReminderDeviceState>(`${path(deviceId)}/schedule`, payload),
};
