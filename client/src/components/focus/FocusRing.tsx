import type { ReactNode } from 'react';

const RADIUS = 134;
const LENGTH = 2 * Math.PI * RADIUS;

/** The big calm circle: empties while working, fills up while resting. */
export function FocusRing({
  share,
  resting,
  still,
  alerting,
  children,
}: {
  /** 0–1 of the phase that is left. */
  share: number;
  resting: boolean;
  /** Paused or over: no glow. */
  still: boolean;
  /** A signal waiting to be noticed: the circle pulses. */
  alerting: boolean;
  children: ReactNode;
}) {
  const visible = resting ? 1 - share : share;
  return (
    <div className="relative mx-auto aspect-square w-[min(19rem,72vw,44dvh)] sideways:col-start-1 sideways:row-span-5 sideways:row-start-1 sideways:w-[62dvh]">
      {alerting ? (
        <span
          aria-hidden
          className="absolute inset-2 animate-[focus-alert_1.4s_ease-in-out_infinite] rounded-full"
        />
      ) : null}
      <div
        aria-hidden
        className={`absolute inset-6 rounded-full bg-brand-500/15 blur-3xl transition-opacity duration-1000 ${
          still
            ? 'opacity-30'
            : 'opacity-100 motion-safe:animate-[focus-breath_8s_ease-in-out_infinite]'
        }`}
      />
      <svg viewBox="0 0 300 300" className="relative h-full w-full -rotate-90" aria-hidden>
        <circle
          cx="150"
          cy="150"
          r={RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          className="text-ink/[0.08]"
        />
        <circle
          cx="150"
          cy="150"
          r={RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={LENGTH}
          strokeDashoffset={LENGTH * (1 - Math.min(1, Math.max(0, visible)))}
          className={`text-brand-500 transition-[stroke-dashoffset,opacity] duration-300 ease-linear ${
            visible <= 0 ? 'opacity-0' : resting ? 'opacity-60' : ''
          }`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
        {children}
      </div>
    </div>
  );
}
