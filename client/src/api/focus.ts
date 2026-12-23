import { apiClient } from '@/api/client';

export type FocusTimer = {
  /** Changes with every action; an outdated press is ignored by the server. */
  rev: number;
  /** null = a timer without a task. */
  taskId: string | null;
  title: string;
  minutes: number;
  parts: number;
  partsDone: number;
  phase: 'work' | 'rest';
  /** Zero-based; during a rest, the part that comes next. */
  part: number;
  planSeconds: number;
  /** Rest after this part; 0 = the next part starts at once. */
  restSeconds: number;
  elapsedSeconds: number;
  running: boolean;
  partSeconds: number[];
  spentSeconds: number;
};

/** Comes once, when the whole task is done. */
export type FocusReport = {
  taskId: string | null;
  title: string;
  minutes: number;
  spentSeconds: number;
  partSeconds: number[];
};

export type FocusResponse = { focus: FocusTimer | null; report: FocusReport | null };

export type FocusAction = 'pause' | 'resume' | 'extend' | 'done' | 'next' | 'stop' | 'seen';

export type FreeTimer = {
  title: string;
  minutes: number;
  /** Work in `parts` with rests between them. */
  breaks: boolean;
  parts?: number;
};

export const focusApi = {
  get: () => apiClient.get<FocusResponse>('/api/focus'),
  start: (taskId: string, deviceId: string) =>
    apiClient.post<FocusResponse>('/api/focus', { action: 'start', taskId, deviceId }),
  startFree: (timer: FreeTimer, deviceId: string) =>
    apiClient.post<FocusResponse>('/api/focus', { action: 'startFree', ...timer, deviceId }),
  act: (action: FocusAction, rev: number) =>
    apiClient.post<FocusResponse>('/api/focus', { action, rev }),
};
