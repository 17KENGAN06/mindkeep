import { Calculator, Droplet, Flame, Footprints, Scale, X, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Input } from '@/components/ui/Input';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import type { NutritionSettings } from '@/types/nutrition';

export type GoalsPatch = {
  calorieGoal: number;
  waterGoal: number;
  stepsGoal: number;
  weightGoal: number | null;
};

type Draft = { calories: string; water: string; steps: string; weight: string };

function draftFrom(settings: NutritionSettings): Draft {
  return {
    calories: String(settings.calorieGoal),
    water: String(settings.waterGoal),
    steps: String(settings.stepsGoal ?? 10000),
    weight: settings.weightGoal == null ? '' : (Math.round(settings.weightGoal * 10) / 10).toFixed(1),
  };
}

type Props = {
  open: boolean;
  settings: NutritionSettings;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (patch: GoalsPatch) => void;
  /** Opens the calorie calculator (sex, age, height, activity). */
  onOpenHelper: () => void;
};

/**
 * All daily goals in one dialog. They are set once and changed rarely, so they live here instead
 * of as inputs inside every card.
 */
export function NutritionGoalsDialog({ open, settings, saving, error, onClose, onSave, onOpenHelper }: Props) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<Draft>(() => draftFrom(settings));
  const [localError, setLocalError] = useState<string | null>(null);
  useLockBodyScroll(open);

  // Start from the saved goals each time the dialog opens (not on background refetches).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(draftFrom(settings));
      setLocalError(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const calories = Number(draft.calories);
    const water = Number(draft.water);
    const steps = Number(draft.steps);
    const weightText = draft.weight.trim().replace(',', '.');
    const weight = weightText === '' ? null : Number(weightText);
    if (!Number.isFinite(calories) || calories < 500 || calories > 10000) {
      setLocalError(t('calories.errors.calorieGoal'));
      return;
    }
    if (!Number.isFinite(water) || water < 1 || water > 20) {
      setLocalError(t('calories.errors.waterGoal'));
      return;
    }
    if (!Number.isFinite(steps) || steps < 1000 || steps > 100000) {
      setLocalError(t('calories.errors.stepsGoal'));
      return;
    }
    if (weight !== null && (!Number.isFinite(weight) || weight < 20 || weight > 400)) {
      setLocalError(t('calories.errors.weightGoal'));
      return;
    }
    setLocalError(null);
    onSave({
      calorieGoal: Math.round(calories),
      waterGoal: Math.round(water),
      stepsGoal: Math.round(steps),
      weightGoal: weight === null ? null : Math.round(weight * 10) / 10,
    });
  };

  const field = (
    key: keyof Draft,
    Icon: LucideIcon,
    label: string,
    unit: string,
    props: { min: string; max: string; step?: string; decimal?: boolean },
  ) => (
    <div className="flex items-start gap-3">
      <span className="mt-7 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/12 text-brand-500">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <Input
          id={`goal-${key}`}
          label={unit ? `${label} (${unit})` : label}
          type={props.decimal ? 'text' : 'number'}
          inputMode={props.decimal ? 'decimal' : 'numeric'}
          min={props.decimal ? undefined : props.min}
          max={props.decimal ? undefined : props.max}
          step={props.step}
          autoComplete="off"
          value={draft[key]}
          onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))}
        />
      </div>
    </div>
  );

  return createPortal(
    <div
      className="mk-overlay fixed inset-0 z-[90] flex items-end justify-center bg-ink/40 p-4 overscroll-none sm:items-center"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="nutrition-goals-title"
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-panel p-5 shadow-lg"
        onSubmit={onSubmit}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="nutrition-goals-title" className="text-lg font-semibold text-ink">
              {t('calories.goalsTitle')}
            </h3>
            <p className="mt-1 text-sm text-muted">{t('calories.goalsSubtitle')}</p>
          </div>
          <button
            type="button"
            aria-label={t('home.mobileNav.close')}
            className="rounded-full p-1.5 text-muted transition hover:bg-brand-500/10 hover:text-ink"
            onClick={onClose}
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-1 pb-1">
          {field('calories', Flame, t('calories.calorieGoal'), '', { min: '500', max: '10000', step: '50' })}
          <div className="pl-12">
            <button
              type="button"
              className="inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-xs font-semibold text-brand-700 ring-1 ring-line/70 transition touch-manipulation hover:bg-brand-50 hover:ring-brand-400"
              onClick={onOpenHelper}
            >
              <Calculator className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {t('calories.helper.open')}
            </button>
            <p className="mt-1.5 text-xs text-muted">{t('calories.helper.openHint')}</p>
          </div>
          {field('water', Droplet, t('calories.waterGoal'), '', { min: '1', max: '20' })}
          {field('steps', Footprints, t('calories.stepsGoal'), '', { min: '1000', max: '100000', step: '500' })}
          {field('weight', Scale, t('calories.weightGoal'), '', { min: '20', max: '400', decimal: true })}
          <p className="pl-12 text-xs text-muted">{t('calories.goalsWeightOptional')}</p>
          <ErrorMessage message={localError ?? error ?? undefined} />
        </div>

        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" isLoading={saving}>
            {t('calories.goalsSave')}
          </Button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
