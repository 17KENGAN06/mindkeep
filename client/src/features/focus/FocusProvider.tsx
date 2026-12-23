import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { focusApi, type FocusAction, type FreeTimer } from '@/api/focus';
import { FocusPill } from '@/components/focus/FocusPill';
import { FocusReportScreen, FocusScreen } from '@/components/focus/FocusScreen';
import { FocusSplitDialog } from '@/components/focus/FocusSplitDialog';
import { SilenceButton } from '@/components/focus/SilenceButton';
import { userHasModule } from '@/config/appModules';
import { useAuth } from '@/features/auth/useAuth';
import { FocusContext, FocusLeftContext } from '@/features/focus/focusContext';
import {
  clockLabel,
  takeSignal,
  useCountdown,
  useFocusActions,
  useFocusQuery,
  useRefreshAfterFocus,
} from '@/features/focus/useFocus';
import { playChime, stopChime } from '@/features/reminders/chime';
import { focusSignalsWanted, soundIsOn } from '@/features/reminders/localState';
import { askNotificationAccess, showHiddenNotification } from '@/features/reminders/push';
import { useReminderDevice, useSwitchReminders } from '@/features/reminders/useReminderDevice';
import { useUpdateDailyTask } from '@/features/tasks/useDailyTasks';
import type { DailyTask } from '@/types/dailyTask';

/** From this length on we suggest working in parts. */
const LONG_MINUTES = 40;
const TITLE_MARK = '\u2009·\u2009';
const plainTitle = () => document.title.split(TITLE_MARK).pop() ?? '';
/** An unnoticed signal rings and blinks this long. */
const ALERT_SECONDS = 60;
/** The next part runs already, nothing to answer: a short ring. */
const PASSING_SECONDS = 5;
/** Written when the signal is noticed, so other MindKeep tabs fall silent too. */
const NOTICED_KEY = 'mk_focus_noticed';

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
  /** A signal nobody reacted to yet; `waits` = it rings until switched off. */
  const [signal, setSignal] = useState<{ text: string; waits: boolean } | null>(null);
  const alert = signal?.text ?? null;
  useRefreshAfterFocus(data);

  const focus = data?.focus ?? null;
  const report = data?.report ?? null;

  const onEnd = async () => {
    if (!focus) return;
    const first = takeSignal(`${focus.taskId}:${focus.rev}`);
    const resting = focus.phase === 'rest';
    const last = focus.part + 1 >= focus.parts;
    if (first) {
      const key = resting
        ? 'back'
        : focus.parts < 2
          ? 'timeUp'
          : last
            ? focus.taskId
              ? 'finished'
              : 'timeUp'
            : focus.restSeconds > 0
              ? 'rest'
              : 'next';
      const waits = key !== 'next';
      playChime(resting ? 'restEnd' : 'workEnd', waits ? ALERT_SECONDS : PASSING_SECONDS);
      navigator.vibrate?.([250, 150, 250]);
      setSignal({ text: t(`focus.signal.${key}`), waits });
      if (focusSignalsWanted()) {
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
    if (alert) return undefined;
    document.title = `${clock}${TITLE_MARK}${plainTitle()}`;
    return () => {
      document.title = plainTitle();
    };
  }, [clock, alert]);

  // A signal blinks here and in the tab strip and rings until the person reacts.
  useEffect(() => {
    if (!alert) return undefined;
    let shown = false;
    const blink = () => {
      shown = !shown;
      document.title = `${shown ? '🔔' : '○'} ${alert}${TITLE_MARK}${plainTitle()}`;
    };
    blink();
    const silence = () => {
      stopChime();
      setSignal(null);
    };
    const noticed = () => {
      silence();
      try {
        localStorage.setItem(NOTICED_KEY, String(Date.now()));
      } catch {
        // Private mode: other tabs ring on.
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === NOTICED_KEY) silence();
    };
    // A click on the system notification.
    const onWorker = (event: MessageEvent<{ type?: string } | null>) => {
      if (event.data?.type === 'mindkeep-open') noticed();
    };
    const worker = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
    const timer = window.setInterval(blink, 1000);
    const end = window.setTimeout(() => setSignal(null), ALERT_SECONDS * 1000);
    // Not pointerdown: on a touch screen the button would vanish before the tap lands on it.
    window.addEventListener('click', noticed, true);
    window.addEventListener('keydown', noticed);
    window.addEventListener('storage', onStorage);
    worker?.addEventListener('message', onWorker);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(end);
      window.removeEventListener('click', noticed, true);
      window.removeEventListener('keydown', noticed);
      window.removeEventListener('storage', onStorage);
      worker?.removeEventListener('message', onWorker);
      document.title = plainTitle();
    };
  }, [alert]);

  const allowSignals = () => {
    // Straight from the click: browsers show the permission question only then.
    if (focusSignalsWanted()) {
      if (reminders && !reminders.device.focus) switchReminders({ focus: true });
      else void askNotificationAccess();
    }
  };

  const start = (task: DailyTask) => {
    allowSignals();
    run({ taskId: task.id });
    setOpen(true);
  };

  const beginFree = (free: FreeTimer) => {
    allowSignals();
    run({ free });
    setOpen(true);
  };

  const begin = (task: DailyTask) => {
    if (focus?.taskId === task.id) {
      setOpen(true);
      return;
    }
    if (task.splitCount < 2 && task.minutes >= LONG_MINUTES && (task.spentSeconds ?? 0) < 60) {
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

  const beginRef = useRef({ begin, beginFree });
  useEffect(() => {
    beginRef.current = { begin, beginFree };
  });
  const stable = useMemo(
    () => ({
      begin: (task: DailyTask) => beginRef.current.begin(task),
      beginFree: (free: FreeTimer) => beginRef.current.beginFree(free),
      show: () => setOpen(true),
    }),
    [],
  );
  const ready = data !== undefined;
  const value = useMemo(() => (ready ? { focus, ...stable } : null), [ready, focus, stable]);

  const act = (action: FocusAction) => {
    if (!focus) return;
    stopChime();
    setSignal(null);
    run({ action, rev: focus.rev });
    if (action === 'stop') setOpen(false);
  };

  const onSilence =
    signal?.waits && soundIsOn()
      ? () => {
          stopChime();
          setSignal(null);
        }
      : undefined;

  return (
    <FocusContext.Provider value={value}>
      <FocusLeftContext.Provider value={left}>{children}</FocusLeftContext.Provider>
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
          onSilence={onSilence}
          onClose={() => {
            setOpen(false);
            dismissReport();
          }}
        />
      ) : focus && open ? (
        <FocusScreen
          focus={focus}
          left={left}
          alerting={alert !== null}
          onSilence={onSilence}
          busy={isPending}
          failed={isError}
          onAct={act}
          onClose={() => setOpen(false)}
        />
      ) : focus ? (
        <FocusPill focus={focus} left={left} alert={alert} onOpen={() => setOpen(true)} />
      ) : isError ? (
        <FocusPill focus={null} left={0} alert={null} onOpen={() => dismissReport()} />
      ) : null}
      {onSilence && !report && !(focus && open) ? (
        <SilenceButton
          onClick={onSilence}
          className="fixed bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.5rem)] left-3 z-[60] shadow-lg sm:left-5"
        />
      ) : null}
    </FocusContext.Provider>
  );
}
