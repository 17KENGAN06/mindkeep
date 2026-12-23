import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { FocusTimer } from '@/api/focus';
import { clockLabel } from '@/features/focus/useFocus';

const R = 15;
const LENGTH = 2 * Math.PI * R;

/** The folded timer in the corner. Without a timer it says that starting did not work. */
export function FocusPill({
  focus,
  left,
  alert,
  onOpen,
}: {
  focus: FocusTimer | null;
  left: number;
  /** A signal waiting to be noticed. */
  alert: string | null;
  onOpen: () => void;
}) {
  const { t } = useTranslation();

  // Reminder cards sit in the same corner: they move up.
  useEffect(() => {
    const { style } = document.documentElement;
    style.setProperty('--focus-pill', '4.25rem');
    return () => {
      style.removeProperty('--focus-pill');
    };
  }, []);

  const over = left <= 0;
  const share = focus && focus.planSeconds > 0 ? left / focus.planSeconds : 0;
  const resting = focus?.phase === 'rest';
  const text = !focus
    ? t('focus.error')
    : alert
      ? alert
      : resting
        ? t(over ? 'focus.restOver' : 'focus.resting')
        : over
          ? t('focus.timeUp')
          : focus.running
            ? focus.title
            : t('focus.paused');
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={focus ? `${t('focus.open')}: ${focus.title}` : text}
      className={`fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 z-50 flex min-h-14 max-w-[calc(100vw-1.5rem)] items-center gap-3 rounded-full bg-panel py-2 pr-5 pl-2.5 text-left shadow-lg ring-1 transition hover:ring-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 sm:left-5 sm:max-w-96 ${
        alert
          ? 'animate-[focus-alert_1.4s_ease-in-out_infinite] ring-brand-400'
          : focus && over
            ? 'ring-brand-400'
            : 'ring-line'
      }`}
    >
      {focus ? (
        <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0 -rotate-90 text-brand-500" aria-hidden>
          <circle
            cx="18"
            cy="18"
            r={R}
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            className="opacity-20"
          />
          <circle
            cx="18"
            cy="18"
            r={R}
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH * (1 - (resting ? 1 - share : share))}
          />
        </svg>
      ) : null}
      <span className="min-w-0">
        {focus ? (
          <span className="block text-base leading-tight font-semibold text-ink tabular-nums">
            {clockLabel(left)}
          </span>
        ) : null}
        <span className={`block truncate text-xs ${focus ? 'text-muted' : 'pl-2.5 text-red-500'}`}>
          {text}
        </span>
      </span>
    </button>
  );
}
