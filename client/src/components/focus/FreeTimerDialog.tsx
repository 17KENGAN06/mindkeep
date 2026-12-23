import { Coffee, Minus, Play, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { FreeTimer } from '@/api/focus';
import { SwitchRow } from '@/components/reminders/SwitchRow';
import { Button } from '@/components/ui/Button';
import { hoursLabel } from '@/features/diary/format';
import {
  FREE_MAX,
  FREE_MIN,
  partsOptions,
  preferredOption,
  readFreeTimer,
  saveFreeTimer,
} from '@/features/focus/freeTimer';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';

const PRESETS = [10, 15, 20, 30, 45, 60, 90, 120];
/** Shorter timers need no rest inside. */
const BREAKS_FROM = 31;

const chip = (on: boolean) =>
  `min-h-10 rounded-xl px-1 text-sm font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
    on
      ? 'bg-brand-500 text-on-brand'
      : 'text-muted ring-1 ring-line hover:text-ink hover:ring-brand-400'
  }`;

const STEP =
  'grid h-12 w-12 shrink-0 place-items-center rounded-full text-ink ring-1 ring-line transition hover:bg-brand-500/10 hover:ring-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-40';

/** Settings of a timer without a task: how long, what for, with rests or not. */
export function FreeTimerDialog({
  onStart,
  onClose,
}: {
  onStart: (settings: FreeTimer) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [minutes, setMinutes] = useState(() => readFreeTimer().minutes);
  const [breaks, setBreaks] = useState(() => readFreeTimer().breaks);
  const [stretch, setStretch] = useState(() => readFreeTimer().stretch);
  const [title, setTitle] = useState('');
  useLockBodyScroll(true);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  /** To the next multiple of five, so 25 → 30 and 1 → 5. */
  const step = (direction: 1 | -1) => {
    const next = direction > 0 ? Math.floor(minutes / 5) * 5 + 5 : Math.ceil(minutes / 5) * 5 - 5;
    setMinutes(Math.min(FREE_MAX, Math.max(FREE_MIN, next)));
  };
  const long = minutes >= BREAKS_FROM;
  const options = partsOptions(minutes);
  const chosen = preferredOption(options, stretch);

  return createPortal(
    <div
      className="mk-overlay fixed inset-0 z-[90] flex items-end justify-center overscroll-none bg-ink/40 p-4 sm:items-center"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="free-timer-title"
        onSubmit={(event) => {
          event.preventDefault();
          saveFreeTimer({ minutes, breaks, stretch });
          onStart({
            title: title.trim() || t('focus.free.name'),
            minutes,
            ...(breaks && long ? { breaks: true, parts: chosen.parts } : { breaks: false }),
          });
        }}
        className="w-full max-w-md animate-[rise-in_260ms_ease-out] rounded-3xl bg-panel p-5 shadow-lg ring-1 ring-line sm:p-7"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="free-timer-title" className="text-lg font-semibold text-ink">
            {t('focus.free.title')}
          </h2>
          <button
            type="button"
            aria-label={t('common.cancel')}
            onClick={onClose}
            className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-muted transition hover:bg-brand-500/10 hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <button
            type="button"
            className={STEP}
            aria-label={t('focus.free.less')}
            disabled={minutes <= FREE_MIN}
            onClick={() => step(-1)}
          >
            <Minus className="h-5 w-5" aria-hidden />
          </button>
          <p
            className="text-center text-4xl font-semibold tracking-tight whitespace-nowrap text-ink tabular-nums"
            aria-live="polite"
          >
            {hoursLabel(minutes, t)}
          </p>
          <button
            type="button"
            className={STEP}
            aria-label={t('focus.free.more')}
            disabled={minutes >= FREE_MAX}
            onClick={() => step(1)}
          >
            <Plus className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-4 gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              aria-pressed={preset === minutes}
              onClick={() => setMinutes(preset)}
              className={chip(preset === minutes)}
            >
              {hoursLabel(preset, t)}
            </button>
          ))}
        </div>

        <input
          value={title}
          maxLength={120}
          onChange={(event) => setTitle(event.target.value)}
          aria-label={t('focus.free.what')}
          placeholder={t('focus.free.what')}
          className="mt-4 min-h-12 w-full rounded-2xl bg-transparent px-4 text-base text-ink ring-1 ring-line transition outline-none placeholder:text-muted focus:ring-2 focus:ring-brand-400 sm:text-sm"
        />

        {/* Keeps its place, so the window does not jump while the time changes. */}
        <div className={`mt-4 ${long ? '' : 'invisible'}`}>
          <SwitchRow
            icon={Coffee}
            title={t('focus.free.breaks')}
            hint={t('focus.free.breaksHint')}
            on={breaks}
            onToggle={() => setBreaks(!breaks)}
          />
          <div
            className={`mt-3 grid auto-cols-fr grid-flow-col gap-1.5 ${breaks ? '' : 'invisible'}`}
          >
            {options.map((option) => (
              <button
                key={option.stretch}
                type="button"
                aria-pressed={option === chosen}
                onClick={() => setStretch(option.stretch)}
                className={chip(option === chosen)}
              >
                {option.parts} × {hoursLabel(minutes / option.parts, t)}
              </button>
            ))}
          </div>
        </div>

        <Button type="submit" className="mt-5 w-full">
          <Play className="h-4 w-4 fill-current" aria-hidden />
          {t('focus.free.start')}
        </Button>
      </form>
    </div>,
    document.body,
  );
}
