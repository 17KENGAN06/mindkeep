import { Check, Minus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AppLanguage } from '@/i18n';
import { formatDays, type TrailStep } from '@/components/reminders/reviewTrailSteps';
import { formatDate } from '@/utils/date';

const NODE: Record<TrailStep['state'], string> = {
  done: 'bg-brand-500 text-on-brand',
  passed: 'bg-brand-500/30 text-ink',
  skipped: 'bg-panel text-muted ring-1 ring-line',
  current: 'bg-brand-500/15 text-brand-500 ring-2 ring-brand-500',
  overdue: 'bg-red-500/10 text-red-500 ring-2 ring-red-400/70',
  next: 'bg-panel text-muted ring-1 ring-line',
};

const isBehind = (step: TrailStep) => step.state === 'done' || step.state === 'passed';

type ReviewTrailProps = {
  steps: TrailStep[];
  /** `sm` fits in a list row; `lg` adds the interval, and the date and status when known. */
  size?: 'sm' | 'lg';
};

/** The path of one material: day 3, day 7, day 30. */
export function ReviewTrail({ steps, size = 'sm' }: ReviewTrailProps) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const at = steps.findIndex((step) => step.state === 'current' || step.state === 'overdue');
  const label = t('review.step', { current: at < 0 ? steps.length : at + 1, total: steps.length });

  const mark = (step: TrailStep, icon: string) =>
    step.state === 'done' ? (
      <Check className={icon} strokeWidth={2.5} aria-hidden />
    ) : step.state === 'skipped' ? (
      <Minus className={icon} aria-hidden />
    ) : (
      step.days
    );

  if (size === 'sm') {
    return (
      <span className="inline-flex shrink-0 items-center" role="img" aria-label={label}>
        {steps.map((step, index) => (
          <span key={step.days} className="inline-flex items-center">
            {index > 0 ? (
              <span
                className={`h-px w-2.5 ${isBehind(steps[index - 1]!) ? 'bg-brand-500' : 'bg-line'}`}
              />
            ) : null}
            <span
              className={`grid h-6 w-6 place-items-center rounded-full text-[0.625rem] font-semibold tabular-nums ${NODE[step.state]}`}
            >
              {mark(step, 'h-3 w-3')}
            </span>
          </span>
        ))}
      </span>
    );
  }

  return (
    <ol className="grid grid-cols-3" aria-label={label}>
      {steps.map((step, index) => (
        <li
          key={step.days}
          className="relative flex min-w-0 flex-col items-center px-1 text-center"
          aria-current={index === at ? 'step' : undefined}
        >
          {index > 0 ? (
            <span
              aria-hidden
              className={`absolute top-[1.375rem] right-1/2 mr-[1.875rem] left-[calc(-50%+1.875rem)] h-0.5 rounded-full ${
                isBehind(steps[index - 1]!) ? 'bg-brand-500' : 'bg-line'
              }`}
            />
          ) : null}
          <span
            className={`grid h-11 w-11 place-items-center rounded-full text-sm font-semibold tabular-nums ${NODE[step.state]}`}
          >
            {mark(step, 'h-5 w-5')}
          </span>
          <span
            className={`mt-2 text-xs font-semibold ${index === at ? 'text-ink' : 'text-muted'}`}
          >
            {step.date ? formatDate(step.date, language) : formatDays(step.days, language)}
          </span>
          {step.status ? (
            <span
              className={`mt-0.5 max-w-full text-[0.6875rem] break-words ${step.state === 'overdue' ? 'text-red-500' : 'text-muted'}`}
            >
              {t(`materials.reminderStatus.${step.status}`)}
            </span>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
