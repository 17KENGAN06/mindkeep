import { Check, ChevronDown, Pause, Play, Plus, Square, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { FocusAction, FocusReport, FocusTimer } from '@/api/focus';
import { FocusRing } from '@/components/focus/FocusRing';
import { SilenceButton } from '@/components/focus/SilenceButton';
import { Button } from '@/components/ui/Button';
import { hoursLabel } from '@/features/diary/format';
import { clockLabel } from '@/features/focus/useFocus';
import { setSoundOn, soundIsOn } from '@/features/reminders/localState';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';

function SoundButton() {
  const { t } = useTranslation();
  const [on, setOn] = useState(soundIsOn);
  const Icon = on ? Volume2 : VolumeX;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={t('reminders.sound.title')}
      title={t('reminders.sound.title')}
      onClick={() => {
        setSoundOn(!on);
        setOn(!on);
      }}
      className={`grid h-11 w-11 place-items-center rounded-full transition hover:bg-brand-500/10 ${
        on ? 'text-brand-500' : 'text-muted'
      }`}
    >
      <Icon className="h-5 w-5" aria-hidden />
    </button>
  );
}

function Shell({
  label,
  closeLabel,
  onClose,
  onSilence,
  ring = false,
  children,
}: {
  label: string;
  closeLabel: string;
  onClose: () => void;
  /** Set while a signal rings. */
  onSilence?: () => void;
  /** On a phone turned on its side the circle stands left of the rest. */
  ring?: boolean;
  children: React.ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  useLockBodyScroll(true);
  useEffect(() => {
    const before = document.activeElement;
    root.current?.focus();
    return () => {
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);
  return createPortal(
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
      }}
      className="fixed inset-0 z-[85] flex animate-[fade-in_260ms_ease-out] flex-col overflow-y-auto bg-surface pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none"
    >
      <div className="flex items-center justify-between px-3 sm:px-5">
        {onSilence ? <SilenceButton onClick={onSilence} className="my-1" /> : <SoundButton />}
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-muted transition hover:bg-brand-500/10 hover:text-ink"
        >
          {closeLabel}
          <ChevronDown className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <div
        className={`mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 px-5 text-center sm:gap-8 ${
          ring
            ? 'sideways:grid sideways:max-w-3xl sideways:grid-cols-[auto_minmax(0,1fr)] sideways:content-center sideways:justify-items-center sideways:gap-x-8 sideways:gap-y-3'
            : 'sideways:gap-4'
        }`}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

function PartsLine({ focus }: { focus: FocusTimer }) {
  if (focus.parts < 2) return null;
  return (
    <div className="flex w-full max-w-60 gap-1.5" aria-hidden>
      {Array.from({ length: focus.parts }, (_, index) => (
        <span
          key={index}
          className={`h-1.5 flex-1 rounded-full ${
            index < focus.partsDone
              ? 'bg-brand-500'
              : index === focus.part
                ? 'bg-brand-500/40'
                : 'bg-ink/[0.1]'
          }`}
        />
      ))}
    </div>
  );
}

type ScreenProps = {
  focus: FocusTimer;
  left: number;
  alerting: boolean;
  onSilence?: () => void;
  busy: boolean;
  failed: boolean;
  onAct: (action: FocusAction) => void;
  onClose: () => void;
};

/** One task, one circle, at most two buttons at a time. */
export function FocusScreen({
  focus,
  left,
  alerting,
  onSilence,
  busy,
  failed,
  onAct,
  onClose,
}: ScreenProps) {
  const { t } = useTranslation();
  const resting = focus.phase === 'rest';
  const over = left <= 0;
  const step = { n: focus.part + 1, count: focus.parts };
  const lastPart = focus.part + 1 >= focus.parts;

  const caption = resting
    ? t(over ? 'focus.restOver' : 'focus.resting')
    : over
      ? t('focus.timeUp')
      : !focus.running
        ? t('focus.paused')
        : focus.parts > 1
          ? t('focus.part', step)
          : t('focus.working');

  return (
    <Shell
      label={focus.title}
      closeLabel={t('focus.minimize')}
      ring
      onClose={onClose}
      onSilence={onSilence}
    >
      <div className="flex w-full flex-col items-center gap-3">
        <h2 className="line-clamp-3 text-xl font-semibold break-words text-ink sm:text-2xl">
          {focus.title}
        </h2>
        <PartsLine focus={focus} />
      </div>

      <FocusRing
        share={focus.planSeconds > 0 ? left / focus.planSeconds : 0}
        resting={resting}
        still={over || !focus.running}
        alerting={alerting}
      >
        <p
          className={`font-semibold tracking-tight text-ink tabular-nums ${
            left >= 3600
              ? 'text-5xl sm:text-6xl sideways:text-5xl'
              : 'text-6xl sm:text-7xl sideways:text-6xl'
          }`}
          role="timer"
        >
          {clockLabel(left)}
        </p>
        <p className="mt-2 text-sm font-medium text-muted" aria-live="polite">
          {caption}
        </p>
      </FocusRing>

      <p className="min-h-10 max-w-sm text-sm leading-relaxed text-muted">
        {resting
          ? t(over ? 'focus.restOverHint' : 'focus.restHint', step)
          : over
            ? t('focus.timeUpHint')
            : focus.parts > 1 && !lastPart
              ? focus.restSeconds > 0
                ? t('focus.workHintParts', { time: hoursLabel(focus.restSeconds / 60, t) })
                : t('focus.workHintNext')
              : t(focus.taskId ? 'focus.workHint' : 'focus.free.workHint')}
      </p>

      <div className="flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:justify-center">
        {resting ? (
          <Button type="button" disabled={busy} onClick={() => onAct('next')}>
            <Play className="h-4 w-4 fill-current" aria-hidden />
            {t(over ? 'focus.nextPart' : 'focus.skipRest', step)}
          </Button>
        ) : (
          <>
            <Button
              type="button"
              disabled={busy}
              variant={over ? 'primary' : 'secondary'}
              onClick={() => onAct('done')}
            >
              <Check className="h-4 w-4" aria-hidden />
              {t(
                !lastPart ? 'focus.partDone' : focus.taskId ? 'focus.taskDone' : 'focus.free.done',
              )}
            </Button>
            {over ? (
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => onAct('extend')}
              >
                <Plus className="h-4 w-4" aria-hidden />
                {t('focus.extend')}
              </Button>
            ) : (
              <Button
                type="button"
                disabled={busy}
                className="order-first sm:order-none"
                onClick={() => onAct(focus.running ? 'pause' : 'resume')}
              >
                {focus.running ? (
                  <Pause className="h-4 w-4 fill-current" aria-hidden />
                ) : (
                  <Play className="h-4 w-4 fill-current" aria-hidden />
                )}
                {t(focus.running ? 'focus.pause' : 'focus.resume')}
              </Button>
            )}
          </>
        )}
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => onAct('stop')}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-muted transition hover:text-ink disabled:opacity-50"
      >
        <Square className="h-3.5 w-3.5" aria-hidden />
        {t('focus.stop')}
      </button>
      {failed ? (
        <p className="text-sm text-red-500" role="alert">
          {t('focus.error')}
        </p>
      ) : null}
    </Shell>
  );
}

/** How long it really took, next to the plan. */
export function FocusReportScreen({
  report,
  onSilence,
  onClose,
}: {
  report: FocusReport;
  onSilence?: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const spent = Math.max(1, Math.round(report.spentSeconds / 60));
  const difference = report.minutes - spent;
  const partMinutes = report.partSeconds.map((seconds) =>
    seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 0,
  );
  const planned = report.minutes / Math.max(1, report.partSeconds.length);
  const scale = Math.max(planned, ...partMinutes, 1);
  return (
    <Shell
      label={t('focus.report.title')}
      closeLabel={t('focus.report.close')}
      onClose={onClose}
      onSilence={onSilence}
    >
      <span className="grid h-20 w-20 animate-[rise-in_420ms_ease-out] place-items-center rounded-full bg-brand-500 text-on-brand">
        <Check className="h-9 w-9" aria-hidden />
      </span>
      <div>
        <h2 className="text-2xl font-semibold text-ink">
          {t(report.taskId ? 'focus.report.title' : 'focus.timeUp')}
        </h2>
        <p className="mt-1.5 line-clamp-3 break-words text-muted">{report.title}</p>
      </div>
      <dl className="grid w-full max-w-sm grid-cols-2 gap-3">
        <div className="rounded-3xl bg-panel p-4 ring-1 ring-line">
          <dt className="text-xs text-muted">{t('focus.report.plan')}</dt>
          <dd className="mt-1 text-xl font-semibold text-ink tabular-nums">
            {hoursLabel(report.minutes, t)}
          </dd>
        </div>
        <div className="rounded-3xl bg-brand-500/10 p-4 ring-1 ring-brand-500/40">
          <dt className="text-xs text-muted">{t('focus.report.real')}</dt>
          <dd className="mt-1 text-xl font-semibold text-brand-500 tabular-nums">
            {hoursLabel(spent, t)}
          </dd>
        </div>
      </dl>
      <p className="text-sm text-muted">
        {difference === 0
          ? t('focus.report.exact')
          : t(difference > 0 ? 'focus.report.faster' : 'focus.report.longer', {
              time: hoursLabel(Math.abs(difference), t),
            })}
      </p>
      {partMinutes.length > 1 ? (
        <ul className="w-full max-w-sm space-y-2.5">
          {partMinutes.map((minutes, index) => (
            <li key={index} className="flex items-center gap-3 text-sm">
              <span className="w-5 shrink-0 text-muted tabular-nums">{index + 1}</span>
              <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-ink/[0.08]">
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-brand-500"
                  style={{ width: `${(minutes / scale) * 100}%` }}
                />
              </span>
              <span className="w-24 shrink-0 text-right font-medium text-ink tabular-nums">
                {hoursLabel(minutes, t)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <Button type="button" onClick={onClose}>
        {t('focus.report.ok')}
      </Button>
    </Shell>
  );
}
