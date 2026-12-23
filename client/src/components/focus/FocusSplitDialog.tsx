import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { hoursLabel } from '@/features/diary/format';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import type { DailyTask } from '@/types/dailyTask';

/** Parts of about half an hour, within what a task allows (2–8). */
function partsFor(minutes: number): number {
  return Math.min(8, Math.max(2, Math.round(minutes / 30)));
}

/** A long task: offers parts with rests, does not insist. */
export function FocusSplitDialog({
  task,
  busy,
  failed,
  onPick,
  onClose,
}: {
  task: DailyTask;
  busy: boolean;
  failed: boolean;
  onPick: (parts: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  useLockBodyScroll(true);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const parts = partsFor(task.minutes);
  return createPortal(
    <div
      className="mk-overlay fixed inset-0 z-[90] flex items-end justify-center overscroll-none bg-ink/40 p-4 sm:items-center"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="focus-split-title"
        className="w-full max-w-md animate-[rise-in_260ms_ease-out] rounded-3xl bg-panel p-5 text-center shadow-lg ring-1 ring-line sm:p-7"
      >
        <h2 id="focus-split-title" className="text-xl font-semibold text-ink">
          {t('focus.split.title')}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {t('focus.split.body', { time: hoursLabel(task.minutes, t) })}
        </p>
        <div className="mx-auto mt-5 flex max-w-64 gap-1.5" aria-hidden>
          {Array.from({ length: parts }, (_, index) => (
            <span key={index} className="h-2 flex-1 rounded-full bg-brand-500" />
          ))}
        </div>
        <div className="mt-6 flex flex-col gap-2">
          <Button
            type="button"
            className="w-full"
            autoFocus
            isLoading={busy}
            onClick={() => onPick(parts)}
          >
            {t('focus.split.yes', { count: parts, time: hoursLabel(task.minutes / parts, t) })}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            disabled={busy}
            onClick={() => onPick(1)}
          >
            {t('focus.split.no')}
          </Button>
        </div>
        {failed ? (
          <p className="mt-2 text-sm text-red-500" role="alert">
            {t('focus.error')}
          </p>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
