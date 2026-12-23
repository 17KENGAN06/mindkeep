import { Platform } from 'react-native';
import { apiClient } from './client';

export type ReminderKind = 'water' | 'diary';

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
  /** What is switched on on this phone; known = it already answered. */
  device: { known: boolean; water: boolean; diary: boolean };
  /** Switched on on another device. */
  elsewhere: { water: boolean; diary: boolean };
};

const path = (deviceId: string) => `/api/reminder-devices/${deviceId}`;

export const reminderDeviceApi = {
  get: (deviceId: string) => apiClient.get<ReminderDeviceState>(path(deviceId)),
  update: (deviceId: string, switches: Partial<Record<ReminderKind, boolean>>) =>
    apiClient.put<ReminderDeviceState>(path(deviceId), {
      kind: Platform.OS === 'ios' ? 'ios' : 'android',
      ...switches,
    }),
  updateSchedule: (deviceId: string, change: Partial<ReminderSchedule>) =>
    apiClient.put<ReminderDeviceState>(`${path(deviceId)}/schedule`, change),
};
