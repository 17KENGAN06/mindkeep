import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  focusApi,
  type FocusAction,
  type FocusResponse,
  type FreeTimer,
} from '../../api/focus';
import { secondsLeft } from './focusPhases';
import { focusSettingsReady } from './focusSettings';

const KEY = ['focus'];

/** `at` = when the answer arrived; the countdown runs from there. */
export type FocusData = FocusResponse & { at: number };

/** Parts are long, so a few hundred ms past the end make sure the server's clock agrees. */
const AFTER_END_MS = 400;
/** The phone slept through the end: its notification has told the person already. */
const LATE_MS = 5000;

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
      await focusSettingsReady;
      const next = await focusApi.get();
      return merge(queryClient.getQueryData<FocusData>(KEY), next);
    },
    enabled,
    // The timer can be moved on another device, and it runs on while the app is closed.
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
        ? focusApi.start(input.taskId)
        : 'free' in input
          ? focusApi.startFree(input.free)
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
    // The first answer may have closed parts that ended while the app was shut.
    if (first && !active) return;
    void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['diary'] });
  }, [mark, active, queryClient]);
}

/** Whole seconds left, and one call when the phase ends; `late` = the app was asleep at that moment. */
export function useCountdown(data: FocusData | undefined, onEnd: (late: boolean) => void): number {
  const focus = data?.focus ?? null;
  const at = data?.at ?? 0;
  const [now, setNow] = useState(() => Date.now());
  const callback = useRef(onEnd);
  useEffect(() => {
    callback.current = onEnd;
  });

  useEffect(() => {
    if (!focus?.running) return undefined;
    const label = (time: number) => Math.ceil(secondsLeft(focus, at, Math.max(time, at)));
    // Checked often, drawn only when the clock really shows another second.
    const tick = () => {
      const time = Date.now();
      setNow((shown) => (label(shown) === label(time) ? shown : time));
    };
    const timer = setInterval(tick, 250);
    const subscription = AppState.addEventListener('change', tick);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [focus, at]);

  useEffect(() => {
    if (!focus?.running) return undefined;
    const left = secondsLeft(focus, at, Date.now()) * 1000;
    // Over before the app opened: the screen says so, no signal.
    if (left <= 0) return undefined;
    const due = Date.now() + left + AFTER_END_MS;
    const timer = setTimeout(() => callback.current(Date.now() - due > LATE_MS), left + AFTER_END_MS);
    return () => clearTimeout(timer);
  }, [focus, at]);

  return focus ? Math.ceil(secondsLeft(focus, at, Math.max(now, at))) : 0;
}

/** "24:05", or "1:24:05" from an hour on. */
export function clockLabel(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
