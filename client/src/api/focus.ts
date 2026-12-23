import { apiClient } from '@/api/client';

export type FocusTimer = {
  /** Changes with every action; an outdated press is ignored by the server. */
  rev: number;
  taskId: string;
  title: string;
  minutes: number;
  parts: number;
  partsDone: number;
  phase: 'work' | 'rest';
  /** Zero-based; during a rest, the part that comes next. */
  part: number;
  planSeconds: number;
  elapsedSeconds: number;
  running: boolean;
  partSeconds: number[];
  spentSeconds: number;
};

/** Comes once, when the whole task is done. */
export type FocusReport = {
  taskId: string;
  title: string;
  minutes: number;
  spentSeconds: number;
  partSeconds: number[];
};

export type FocusResponse = { focus: FocusTimer | null; report: FocusReport | null };

export type FocusAction = 'pause' | 'resume' | 'extend' | 'done' | 'next' | 'stop' | 'seen';

export const focusApi = {
  get: () => apiClient.get<FocusResponse>('/api/focus'),
  start: (taskId: string, deviceId: string) =>
    apiClient.post<FocusResponse>('/api/focus', { action: 'start', taskId, deviceId }),
  act: (action: FocusAction, rev: number) =>
    apiClient.post<FocusResponse>('/api/focus', { action, rev }),
};
