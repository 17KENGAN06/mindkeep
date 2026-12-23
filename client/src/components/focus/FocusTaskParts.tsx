import { Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { buttonClasses } from '@/components/ui/Button';
import { hoursLabel } from '@/features/diary/format';
import { useFocusTimer } from '@/features/focus/focusContext';
import type { DailyTask } from '@/types/dailyTask';

/** "Start" on a task row; for the task in work it opens the timer. */
export function FocusButton({
  task,
  compact = false,
  quiet = false,
  disabled,
}: {
  task: DailyTask;
  /** Icon only; `small` for the narrow week columns. */
  compact?: boolean | 'small';
  /** Shows on hover of the row (always on touch screens). */
  quiet?: boolean;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const timer = useFocusTimer();
  if (!timer) return null;
  const size = compact === 'small' ? 'h-6 w-6' : 'h-8 w-8';
  if (task.completed) return compact ? <span className={`${size} shrink-0`} aria-hidden /> : null;

  const active = timer.focus?.taskId === task.id;
  const label = t(active ? 'focus.open' : 'focus.start');
  if (compact) {
    return (
      <button
        type="button"
        aria-label={`${label}: ${task.title}`}
        title={label}
        disabled={disabled}
        onClick={() => timer.begin(task)}
        className={`inline-flex ${size} shrink-0 items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
          active
            ? 'bg-brand-500 text-on-brand'
            : 'bg-brand-500/10 text-brand-500 hover:bg-brand-500 hover:text-on-brand'
        } ${
          quiet && !active
            ? 'opacity-0 group-hover/task:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100'
            : ''
        }`}
      >
        <Play
          className={`fill-current ${compact === 'small' ? 'ml-px h-2.5 w-2.5' : 'ml-0.5 h-3.5 w-3.5'}`}
          aria-hidden
        />
      </button>
    );
  }
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => timer.begin(task)}
      className={buttonClasses({ size: 'sm', className: 'gap-1.5' })}
    >
      <Play className="h-3.5 w-3.5 fill-current" aria-hidden />
      {label}
    </button>
  );
}

/** Planned time; once the timer has run, the time worked stands before it: "8 / 15 min". */
export function TaskTime({ task }: { task: DailyTask }) {
  const { t } = useTranslation();
  const plan = hoursLabel(task.minutes, t);
  const worked = Math.round((task.spentSeconds ?? 0) / 60);
  if (worked < 1) return <>{plan}</>;
  const time = hoursLabel(worked, t);
  const hint = t('focus.tracked', { time, plan });
  return (
    <span title={hint}>
      <span className="sr-only">{hint}</span>
      <span aria-hidden>
        <span className="font-semibold text-brand-500">
          {worked < 60 && task.minutes < 60 ? worked : time}
        </span>
        {` / ${plan}`}
      </span>
    </span>
  );
}
