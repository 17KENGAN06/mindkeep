import { Footprints, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { MAX_EXTRA_STEPS } from '@/features/nutrition/steps';

type StepsProgressProps = {
  goal: number;
  /** Steps counted by the phone app; null when none came in for the day. */
  deviceCount: number | null;
  /** Steps added by hand for the day. */
  extraSteps: number;
  disabled?: boolean;
  /** Saves the new total of steps added by hand (absolute, not a delta). */
  onSetExtra: (extraSteps: number) => void;
};

/**
 * Day total = phone steps + steps added by hand; the goal is met once the total reaches it.
 * Adding steps (treadmill, phone left at home) adds to what is already there.
 */
export function StepsProgress({ goal, deviceCount, extraSteps, disabled = false, onSetExtra }: StepsProgressProps) {
  const { t, i18n } = useTranslation();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const format = (value: number) => value.toLocaleString(i18n.resolvedLanguage ?? i18n.language);
  const total = (deviceCount ?? 0) + extraSteps;
  const percent = Math.min(100, Math.round((total / Math.max(goal, 1)) * 100));
  const met = total >= goal;

  const onAdd = (event: FormEvent) => {
    event.preventDefault();
    const value = Math.round(Number(draft));
    if (!Number.isFinite(value) || value < 1 || extraSteps + value > MAX_EXTRA_STEPS) {
      setError(t('calories.stepsAddError'));
      return;
    }
    setError(null);
    setDraft('');
    onSetExtra(extraSteps + value);
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
            <Footprints className="h-4 w-4 text-brand-500" aria-hidden />
            <span className="tabular-nums">
              {format(total)} / {format(goal)}
            </span>
          </span>
          <span className={`text-xs font-semibold tabular-nums ${met ? 'text-brand-500' : 'text-muted'}`}>{percent}%</span>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-line/50"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-valuenow={Math.min(total, goal)}
          aria-label={t('calories.stepsTitle')}
        >
          <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${percent}%` }} />
        </div>
        <p className="text-xs text-muted">
          {t('calories.stepsBreakdown', { device: format(deviceCount ?? 0), extra: format(extraSteps) })}
        </p>
      </div>

      <form onSubmit={onAdd}>
        <Input
          id="steps-extra"
          label={t('calories.stepsAddLabel')}
          type="number"
          inputMode="numeric"
          min="1"
          max={MAX_EXTRA_STEPS}
          step="1"
          value={draft}
          error={error ?? undefined}
          onChange={(event) => setDraft(event.target.value)}
          action={
            <Button type="submit" disabled={disabled} className="w-full sm:!w-44">
              <Plus className="h-4 w-4" aria-hidden />
              {t('calories.stepsAdd')}
            </Button>
          }
        />
      </form>
      {extraSteps > 0 ? (
        <button
          type="button"
          disabled={disabled}
          className="text-xs font-semibold text-muted underline-offset-2 hover:text-ink hover:underline disabled:opacity-50"
          onClick={() => onSetExtra(0)}
        >
          {t('calories.stepsResetExtra')}
        </button>
      ) : null}
      <p className="text-xs text-muted">{t('calories.stepsSumHint')}</p>
    </div>
  );
}
