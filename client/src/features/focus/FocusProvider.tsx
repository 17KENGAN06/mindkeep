import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { focusApi, type FocusAction } from '@/api/focus';
import { FocusPill } from '@/components/focus/FocusPill';
import { FocusReportScreen, FocusScreen } from '@/components/focus/FocusScreen';
import { FocusSplitDialog } from '@/components/focus/FocusSplitDialog';
import { userHasModule } from '@/config/appModules';
import { useAuth } from '@/features/auth/useAuth';
import { FocusContext } from '@/features/focus/focusContext';
import {
  clockLabel,
  takeSignal,
  useCountdown,
  useFocusActions,
  useFocusQuery,
  useRefreshAfterFocus,
} from '@/features/focus/useFocus';
import { playChime } from '@/features/reminders/chime';
import { focusSignalsWanted } from '@/features/reminders/localState';
import { askNotificationAccess, showHiddenNotification } from '@/features/reminders/push';
import { useReminderDevice, useSwitchReminders } from '@/features/reminders/useReminderDevice';
import { useUpdateDailyTask } from '@/features/tasks/useDailyTasks';
import type { DailyTask } from '@/types/dailyTask';

/** From this length on we suggest working in parts. */
const LONG_MINUTES = 50;
const TITLE_CLOCK = /^[\d:]+ · /;

/** The task timer on every signed-in page: the screen, the small pill, the signals. */
export function FocusProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const enabled = Boolean(user) && userHasModule(user, 'tasks');
  const { data } = useFocusQuery(enabled);
  const { run, isPending, isError, apply, dismissReport } = useFocusActions();
  const { data: reminders } = useReminderDevice(enabled);
  const { switchReminders } = useSwitchReminders();
  const updateTask = useUpdateDailyTask();
  const [open, setOpen] = useState(false);
  const [splitting, setSplitting] = useState<DailyTask | null>(null);
  const [splitFailed, setSplitFailed] = useState(false);
  useRefreshAfterFocus(data);

  const focus = data?.focus ?? null;
  const report = data?.report ?? null;

  const onEnd = async () => {
    if (!focus) return;
    const first = takeSignal(`${focus.taskId}:${focus.rev}`);
    const resting = focus.phase === 'rest';
    const last = focus.part + 1 >= focus.parts;
    if (first) {
      playChime(resting ? 'restEnd' : 'workEnd');
      if (focusSignalsWanted()) {
        const key = resting ? 'back' : focus.parts < 2 ? 'timeUp' : last ? 'finished' : 'rest';
        void showHiddenNotification({
          title: t(`focus.signal.${key}`),
          body: focus.title,
          tag: 'mindkeep-focus',
          url: '/tasks',
        });
      }
    }
    try {
      const next = await focusApi.act('seen', focus.rev);
      // Another tab or the server closed the last part a moment earlier: the result is known anyway.
      const missed = first && !next.focus && !next.report && !resting && last && focus.parts > 1;
      const partSeconds = focus.partSeconds.slice();
      partSeconds[focus.part] = focus.planSeconds;
      apply(
        missed
          ? {
              focus: null,
              report: {
                taskId: focus.taskId,
                title: focus.title,
                minutes: focus.minutes,
                spentSeconds: partSeconds.reduce((sum, value) => sum + (value ?? 0), 0),
                partSeconds,
              },
            }
          : next,
      );
    } catch {
      // Offline: the timer catches up at the next load.
    }
  };
  const left = useCountdown(data, () => void onEnd());

  // The time is visible in the tab strip while the person works elsewhere.
  const clock = focus?.running && left > 0 ? clockLabel(left) : null;
  useEffect(() => {
    if (!clock) return undefined;
    document.title = `${clock} · ${document.title.replace(TITLE_CLOCK, '')}`;
    return () => {
      document.title = document.title.replace(TITLE_CLOCK, '');
    };
  }, [clock]);

  const start = (task: DailyTask) => {
    // Straight from the click: browsers show the permission question only then.
    if (focusSignalsWanted()) {
      if (reminders && !reminders.device.focus) switchReminders({ focus: true });
      else void askNotificationAccess();
    }
    run({ taskId: task.id });
    setOpen(true);
  };

  const begin = (task: DailyTask) => {
    if (focus?.taskId === task.id) {
      setOpen(true);
      return;
    }
    if (task.splitCount < 2 && task.minutes > LONG_MINUTES && !task.spentSeconds) {
      setSplitFailed(false);
      setSplitting(task);
      return;
    }
    start(task);
  };

  const splitAndStart = async (task: DailyTask, parts: number) => {
    if (parts > 1) {
      try {
        await updateTask.mutateAsync({ id: task.id, payload: { splitCount: parts } });
      } catch {
        setSplitFailed(true);
        return;
      }
    }
    setSplitting(null);
    start(task);
  };

  const beginRef = useRef(begin);
  useEffect(() => {
    beginRef.current = begin;
  });
  const stableBegin = useCallback((task: DailyTask) => beginRef.current(task), []);
  const ready = data !== undefined;
  const value = useMemo(
    () => (ready ? { focus, begin: stableBegin } : null),
    [ready, focus, stableBegin],
  );

  const act = (action: FocusAction) => {
    if (!focus) return;
    run({ action, rev: focus.rev });
    if (action === 'stop') setOpen(false);
  };

  return (
    <FocusContext.Provider value={value}>
      {children}
      {splitting ? (
        <FocusSplitDialog
          task={splitting}
          busy={updateTask.isPending}
          failed={splitFailed}
          onPick={(parts) => {
            if (focusSignalsWanted()) void askNotificationAccess();
            void splitAndStart(splitting, parts);
          }}
          onClose={() => setSplitting(null)}
        />
      ) : null}
      {report ? (
        <FocusReportScreen
          report={report}
          onClose={() => {
            setOpen(false);
            dismissReport();
          }}
        />
      ) : focus && open ? (
        <FocusScreen
          focus={focus}
          left={left}
          busy={isPending}
          failed={isError}
          onAct={act}
          onClose={() => setOpen(false)}
        />
      ) : focus ? (
        <FocusPill focus={focus} left={left} onOpen={() => setOpen(true)} />
      ) : isError ? (
        <FocusPill focus={null} left={0} onOpen={() => dismissReport()} />
      ) : null}
    </FocusContext.Provider>
  );
}
