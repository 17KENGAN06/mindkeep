import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  focusApi,
  type FocusAction,
  type FocusResponse,
  type FocusTimer,
  type FreeTimer,
} from '@/api/focus';
import { getDeviceId } from '@/features/reminders/localState';

const KEY = ['focus'];

/** `at` = when the answer arrived; the countdown runs from there. */
export type FocusData = FocusResponse & { at: number };

/** Parts are long, so a few hundred ms past the end make sure the server's clock agrees. */
const AFTER_END_MS = 400;

/** The report comes only once: it stays on screen until the person closes it. */
function merge(previous: FocusData | undefined, next: FocusResponse): FocusData {
  return {
    focus: next.focus,
    report: next.report ?? (next.focus ? null : (previous?.report ?? null)),
    at: Date.now(),
  };
}

export function useFocusQuery(enabled: boolean) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const next = await focusApi.get();
      return merge(queryClient.getQueryData<FocusData>(KEY), next);
    },
    enabled,
    // The timer can be moved on another device.
    refetchOnWindowFocus: 'always',
    staleTime: 60_000,
  });
}

export function useFocusActions() {
  const queryClient = useQueryClient();
  const apply = useCallback(
    (next: FocusResponse) =>
      queryClient.setQueryData<FocusData>(KEY, (previous) => merge(previous, next)),
    [queryClient],
  );
  const { mutate, isPending, isError, reset } = useMutation({
    scope: { id: 'focus' },
    mutationFn: (
      input: { taskId: string } | { free: FreeTimer } | { action: FocusAction; rev: number },
    ) =>
      'taskId' in input
        ? focusApi.start(input.taskId, getDeviceId())
        : 'free' in input
          ? focusApi.startFree(input.free, getDeviceId())
          : focusApi.act(input.action, input.rev),
    onMutate: () => queryClient.cancelQueries({ queryKey: KEY }),
    onSuccess: apply,
    onError: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
  const dismissReport = () => {
    reset();
    queryClient.setQueryData<FocusData>(KEY, (previous) =>
      previous ? { ...previous, report: null } : previous,
    );
  };
  return { run: mutate, isPending, isError, apply, dismissReport };
}

/** Task lists and the diary show what the timer writes: ticks and real time. */
export function useRefreshAfterFocus(data: FocusData | undefined) {
  const queryClient = useQueryClient();
  const active = Boolean(data?.focus ?? data?.report);
  const mark = data ? `${data.focus?.rev ?? '-'} ${data.report?.taskId ?? ''}` : null;
  const seen = useRef<string | null>(null);
  useEffect(() => {
    if (mark === null) return;
    const first = seen.current === null;
    if (seen.current === mark) return;
    seen.current = mark;
    // The first answer may have closed parts that ended while the site was shut.
    if (first && !active) return;
    void queryClient.invalidateQueries({ queryKey: ['daily-tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['diary'] });
  }, [mark, active, queryClient]);
}

export function secondsLeft(focus: FocusTimer, at: number, now: number): number {
  const elapsed = focus.elapsedSeconds + (focus.running ? Math.max(0, now - at) / 1000 : 0);
  return Math.max(0, focus.planSeconds - elapsed);
}

/** Whole seconds left, updated while running; and one call when the phase ends, also in a hidden tab. */
export function useCountdown(data: FocusData | undefined, onEnd: () => void): number {
  const focus = data?.focus ?? null;
  const at = data?.at ?? 0;
  const [now, setNow] = useState(() => Date.now());
  const callback = useRef(onEnd);
  useEffect(() => {
    callback.current = onEnd;
  });

  const running = Boolean(focus?.running);
  useEffect(() => {
    if (!running) return undefined;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [running, at]);

  useEffect(() => {
    if (!focus?.running) return undefined;
    const left = secondsLeft(focus, at, Date.now()) * 1000;
    // Over before this page opened: the screen says so, no signal.
    if (left <= 0) return undefined;
    const worker = new Worker(new URL('./alarm.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = () => callback.current();
    worker.postMessage(left + AFTER_END_MS);
    return () => worker.terminate();
  }, [focus, at]);

  return focus ? Math.ceil(secondsLeft(focus, at, Math.max(now, at))) : 0;
}

/** Only one of several open MindKeep tabs rings. */
export function takeSignal(key: string): boolean {
  try {
    if (localStorage.getItem('mk_focus_signal') === key) return false;
    localStorage.setItem('mk_focus_signal', key);
  } catch {
    // Private mode: every tab rings.
  }
  return true;
}

/** "24:05", or "1:24:05" from an hour on. */
export function clockLabel(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
