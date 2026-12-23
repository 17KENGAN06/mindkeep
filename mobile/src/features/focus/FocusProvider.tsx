import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { focusApi, type FocusAction, type FreeTimer } from '../../api/focus';
import { userHasModule } from '../../config/appModules';
import type { DailyTask } from '../../types/dailyTask';
import { useAuth } from '../auth/useAuth';
import {
  getPermissionState,
  requestPermission,
  type PermissionState,
} from '../notifications/localReminders';
import { phoneRemindersAvailable } from '../notifications/notificationsModule';
import { useUpdateTask } from '../tasks/useDailyTasks';
import { FocusContext, FocusLeftContext, onFocusScreenRequest } from './focusContext';
import { clearShownFocusSignals, scheduleFocusSignals } from './focusNotifications';
import { endSignal, focusKey, upcomingSignals } from './focusPhases';
import { FocusPill } from './FocusPill';
import { FocusReportScreen, FocusScreen } from './FocusScreen';
import { saveFocusSettings, useFocusSettings } from './focusSettings';
import { playFocusSound, stopFocusSound } from './focusSound';
import { FocusSplitSheet } from './FocusSplitSheet';
import { FreeTimerSheet } from './FreeTimerSheet';
import { useCountdown, useFocusActions, useFocusQuery, useRefreshAfterFocus } from './useFocus';

/** From this length on we suggest working in parts. */
const LONG_MINUTES = 40;
/** An unnoticed signal rings this long. */
const ALERT_MS = 60_000;

/** The task timer over the whole signed-in app: the screen, the small pill, the signals. */
export function FocusProvider({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const enabled = Boolean(user) && userHasModule(user, 'tasks');
  const { data } = useFocusQuery(enabled);
  const { run, isPending, isError, apply, dismissReport } = useFocusActions();
  const { sound, own } = useFocusSettings();
  const updateTask = useUpdateTask();
  const [open, setOpen] = useState(false);
  const [setup, setSetup] = useState(false);
  const [splitting, setSplitting] = useState<DailyTask | null>(null);
  const [splitFailed, setSplitFailed] = useState(false);
  /** A signal nobody reacted to yet; `ringing` = it sounds until switched off. */
  const [signal, setSignal] = useState<{ text: string; ringing: boolean } | null>(null);
  const [permission, setPermission] = useState<PermissionState | null>(null);
  useRefreshAfterFocus(data);

  const focus = data?.focus ?? null;
  const report = data?.report ?? null;
  /** Started or last touched on this phone. A timer running elsewhere is shown but does not ring here. */
  const mine = focus !== null && own === focusKey(focus);

  const silence = () => {
    stopFocusSound();
    setSignal(null);
  };

  const onEnd = async (late: boolean) => {
    if (!focus) return;
    const kind = endSignal(focus);
    if (!late) {
      const waits = kind !== 'next';
      setSignal({ text: t(`focus.signal.${kind}`), ringing: waits && mine && sound });
      if (mine) playFocusSound(kind === 'back' ? 'rest' : waits ? 'work' : 'next', !waits);
    }
    try {
      const next = await focusApi.act('seen', focus.rev);
      // Another device or the server closed the last part a moment earlier: the result is known anyway.
      const last = focus.phase === 'work' && focus.parts > 1 && focus.part + 1 >= focus.parts;
      const partSeconds = focus.partSeconds.slice();
      partSeconds[focus.part] = focus.planSeconds;
      apply(
        last && !next.focus && !next.report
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
  const left = useCountdown(data, (late) => void onEnd(late));

  // The app does not run while closed: the phone itself keeps the coming signals.
  const at = data?.at ?? 0;
  const loaded = data !== undefined;
  const language = i18n.language;
  useEffect(() => {
    if (!loaded) return;
    const events = focus && mine ? upcomingSignals(focus, at, Date.now()) : [];
    scheduleFocusSignals(events, focus?.title ?? '', sound, t);
  }, [loaded, focus, at, mine, sound, permission, language, t]);

  // The timer was closed, here or elsewhere: the next one is this phone's only if started here.
  const running = useRef<boolean | null>(null);
  const exists = focus !== null;
  useEffect(() => {
    if (!loaded) return;
    if (!exists && running.current !== false) {
      saveFocusSettings({ own: null });
      setOpen(false);
    }
    running.current = exists;
  }, [loaded, exists]);

  useEffect(() => {
    const check = () => {
      void clearShownFocusSignals().catch(() => undefined);
      void getPermissionState().then(setPermission, () => undefined);
    };
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
      else if (state === 'background') stopFocusSound();
    });
    return () => {
      subscription.remove();
      stopFocusSound();
    };
  }, []);

  useEffect(() => {
    if (!signal) return undefined;
    const end = setTimeout(silence, ALERT_MS);
    return () => clearTimeout(end);
  }, [signal]);

  useEffect(() => onFocusScreenRequest(() => setOpen(true)), []);

  /** The first start asks the phone for permission: only then do signals reach a closed app. */
  const allowSignals = () => {
    if (permission !== 'undetermined') return;
    void requestPermission(t('notifications.push.channel')).then(setPermission, () => undefined);
  };

  const start = (task: DailyTask) => {
    allowSignals();
    saveFocusSettings({ own: task.id });
    run({ taskId: task.id });
    setOpen(true);
  };

  const beginFree = (free: FreeTimer) => {
    allowSignals();
    saveFocusSettings({ own: 'free' });
    run({ free });
    setOpen(true);
  };

  const begin = (task: DailyTask) => {
    if (focus?.taskId === task.id) {
      setOpen(true);
      return;
    }
    if ((task.splitCount ?? 1) < 2 && task.minutes >= LONG_MINUTES && (task.spentSeconds ?? 0) < 60) {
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
  const stable = useMemo(
    () => ({
      begin: (task: DailyTask) => beginRef.current(task),
      setup: () => setSetup(true),
      show: () => setOpen(true),
    }),
    [],
  );
  const value = useMemo(() => (loaded ? { focus, ...stable } : null), [loaded, focus, stable]);

  const act = (action: FocusAction) => {
    if (!focus) return;
    silence();
    saveFocusSettings({ own: focusKey(focus) });
    run({ action, rev: focus.rev });
    if (action === 'stop') setOpen(false);
  };

  const onSilence = signal?.ringing ? silence : undefined;

  return (
    <FocusContext.Provider value={value}>
      <View
        style={styles.fill}
        // Any touch means the signal was noticed. Never takes the touch itself.
        onStartShouldSetResponderCapture={() => {
          if (signal) silence();
          return false;
        }}
      >
        <FocusLeftContext.Provider value={left}>{children}</FocusLeftContext.Provider>
        {setup ? (
          <FreeTimerSheet
            onStart={(settings) => {
              setSetup(false);
              beginFree(settings);
            }}
            onClose={() => setSetup(false)}
          />
        ) : null}
        {splitting ? (
          <FocusSplitSheet
            task={splitting}
            busy={updateTask.isPending}
            failed={splitFailed}
            onPick={(parts) => void splitAndStart(splitting, parts)}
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
            alerting={signal !== null}
            onSilence={onSilence}
            busy={isPending}
            failed={isError}
            notifyOff={phoneRemindersAvailable && permission === 'denied'}
            onAct={act}
            onClose={() => setOpen(false)}
          />
        ) : focus ? (
          <FocusPill
            focus={focus}
            left={left}
            alert={signal?.text ?? null}
            onSilence={onSilence}
            onOpen={() => setOpen(true)}
          />
        ) : isError ? (
          <FocusPill focus={null} left={0} alert={null} onOpen={() => { setOpen(false); dismissReport(); }} />
        ) : null}
      </View>
    </FocusContext.Provider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
