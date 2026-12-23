import { Play, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FreeTimerDialog } from '@/components/focus/FreeTimerDialog';
import { buttonClasses } from '@/components/ui/Button';
import { useFocusLeft, useFocusTimer } from '@/features/focus/focusContext';
import { clockLabel } from '@/features/focus/useFocus';
import { readFreeTimer } from '@/features/focus/freeTimer';

const R = 26;
const LENGTH = 2 * Math.PI * R;

/** A timer for anything, no task needed; while a timer runs, the card shows it. */
export function FocusCard() {
  const { t } = useTranslation();
  const timer = useFocusTimer();
  const left = useFocusLeft();
  const [setup, setSetup] = useState(false);
  if (!timer) return null;

  const { focus } = timer;
  const share = focus && focus.planSeconds > 0 ? left / focus.planSeconds : 1;
  const Icon = focus ? Play : SlidersHorizontal;
  return (
    <section
      data-tour-id="tasks-timer"
      className="dash-card rounded-3xl bg-panel p-5 shadow-sm ring-1 ring-line"
    >
      <div className="flex items-center gap-4">
        <div className="relative h-20 w-20 shrink-0 text-brand-500">
          <svg viewBox="0 0 60 60" className="h-full w-full -rotate-90" aria-hidden>
            <circle
              cx="30"
              cy="30"
              r={R}
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              className="opacity-20"
            />
            <circle
              cx="30"
              cy="30"
              r={R}
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={LENGTH}
              strokeDashoffset={LENGTH * (1 - share)}
              className={share <= 0 ? 'opacity-0' : ''}
            />
          </svg>
          <span className="absolute inset-0 grid place-items-center text-sm font-semibold text-ink tabular-nums">
            {clockLabel(focus ? left : readFreeTimer().minutes * 60)}
          </span>
        </div>
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-sm font-semibold break-words text-ink">
            {focus ? focus.title : t('focus.free.card')}
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            {focus
              ? t(
                  focus.phase === 'rest'
                    ? 'focus.resting'
                    : focus.running
                      ? 'focus.working'
                      : 'focus.paused',
                )
              : t('focus.free.hint')}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => (focus ? timer.show() : setSetup(true))}
        className={buttonClasses({ size: 'sm', className: 'mt-4 w-full' })}
      >
        <Icon className={`h-4 w-4 ${focus ? 'fill-current' : ''}`} aria-hidden />
        {t(focus ? 'focus.open' : 'focus.free.setup')}
      </button>
      {setup ? (
        <FreeTimerDialog
          onStart={(settings) => {
            setSetup(false);
            timer.beginFree(settings);
          }}
          onClose={() => setSetup(false)}
        />
      ) : null}
    </section>
  );
}
