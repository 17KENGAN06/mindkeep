import {
  Check,
  CircleAlert,
  LoaderCircle,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { mutationErrorMessage } from '@/features/billing/planLimit';
import {
  useBuildMealPlan,
  useMealPlan,
  useRemoveMealPlan,
  useSwapDish,
} from '@/features/nutrition/useMealPlan';
import { useCreateMeal } from '@/features/nutrition/useNutrition';
import type { AppLanguage } from '@/i18n';
import type { Meal, MealPlanPeriod, PlannedDish } from '@/types/nutrition';
import { formatDayMonth, shiftDateKey, weekdayShort } from '@/utils/date';

const WISHES_MAX = 500;
const PERIOD_LABEL = { week: 'tasks.layoutWeek', month: 'tasks.layoutMonth' } as const;
const DAY_MS = 86_400_000;

function errorKey(error: unknown): string | null {
  switch (error instanceof ApiError ? error.code : null) {
    case 'MEAL_PLAN_FAILED':
      return 'calories.plan.errors.failed';
    case 'MEAL_PLAN_CHANGED':
      return 'calories.plan.errors.changed';
    case 'MEAL_SWAP_DAILY_LIMIT':
      return 'calories.plan.errors.swapLimit';
    case 'MEAL_PLAN_UNAVAILABLE':
      return 'calories.plan.errors.unavailable';
    case 'RATE_LIMITED':
      return 'aiSetup.errors.busy';
    case 'TIMEOUT':
      return 'aiSetup.errors.timeout';
    default:
      return null;
  }
}

/** A date that ends a sentence: "27 дек." brings its own dot. */
function endDate(date: string, language: AppLanguage): string {
  return formatDayMonth(date, language).replace(/\.$/, '');
}

/** Which of the 7 menu days falls on this date (a month repeats them by weekday). */
function menuDay(from: string, date: string): number {
  const days = Math.round((Date.parse(date) - Date.parse(from)) / DAY_MS);
  return ((days % 7) + 7) % 7;
}

type MealPlanSectionProps = {
  /** The day the page shows: eaten dishes are written to it. */
  selectedDate: string;
  today: string;
  language: AppLanguage;
  dayMeals: Meal[];
  macrosEnabled: boolean;
  onCalculateCalories: () => void;
  onSetWeightGoal: () => void;
  onLogWeight: () => void;
};

/** The last card of Nutrition: a menu from AI for the person's own calories and goal. */
export function MealPlanSection(props: MealPlanSectionProps) {
  const { t } = useTranslation();
  const { language, today } = props;
  const planQuery = useMealPlan();
  const build = useBuildMealPlan();
  const [period, setPeriod] = useState<MealPlanPeriod>('week');
  const [meals, setMeals] = useState(4);
  const [wishes, setWishes] = useState('');
  const [again, setAgain] = useState(false);

  const data = planQuery.data;
  const plan = data?.plan ?? null;
  const ended = plan !== null && today > plan.to;

  const onBuild = () => {
    build.mutate(
      { period, mealsPerDay: meals, wishes: wishes.trim() },
      { onSuccess: () => setAgain(false) },
    );
  };

  let body: ReactNode;
  if (planQuery.isError) {
    body = <ErrorMessage message={t('calories.plan.errors.unavailable')} />;
  } else if (!data) {
    body = <LoaderCircle className="h-5 w-5 animate-spin text-brand-500" aria-hidden />;
  } else if (build.isPending) {
    body = (
      <div className="flex flex-col items-center gap-3 py-10 text-center" role="status">
        <Sparkles className="h-8 w-8 animate-pulse text-brand-500" aria-hidden />
        <p className="text-base font-semibold text-ink">{t('calories.plan.building')}</p>
        <p className="text-sm text-muted">{t('calories.plan.buildingHint')}</p>
      </div>
    );
  } else if (plan && !again) {
    body = (
      <Menu
        {...props}
        plan={plan}
        ended={ended}
        goalNow={data.basis.calorieGoal}
        onAgain={() => {
          setPeriod(plan.period);
          setMeals(plan.days[0]?.length ?? 4);
          setWishes(plan.wishes);
          build.reset();
          setAgain(true);
        }}
      />
    );
  } else {
    const { basis, quota } = data;
    const low = basis.calorieGoal < basis.minCalories;
    const left = Math.max(0, quota.limit - quota.used);
    const kg = (value: number) => `${value.toLocaleString(language)} ${t('calories.kg')}`;
    const needs = [
      {
        key: 'calories',
        label: t('calories.plan.needCalories'),
        value: `${basis.calorieGoal.toLocaleString(language)} ${t('calories.kcal')}`,
        // Every account starts with 2000: it works, but it is not this person's own number.
        ok: !basis.calorieGoalDefault && !low,
        note: basis.calorieGoalDefault ? t('calories.plan.defaultGoal') : null,
        action: t('calories.plan.calculate'),
        onFill: props.onCalculateCalories,
      },
      {
        key: 'weight',
        label: t('calories.plan.needWeight'),
        value: basis.currentWeightKg === null ? null : kg(basis.currentWeightKg),
        ok: basis.currentWeightKg !== null,
        note: null,
        action: t('calories.plan.fill'),
        onFill: props.onLogWeight,
      },
      {
        key: 'goal',
        label: t('calories.plan.needGoal'),
        value: basis.weightGoalKg === null ? null : kg(basis.weightGoalKg),
        ok: basis.weightGoalKg !== null,
        note: null,
        action: t('calories.plan.fill'),
        onFill: props.onSetWeightGoal,
      },
    ];
    const buildError = build.isError
      ? t(errorKey(build.error) ?? 'calories.plan.errors.failed')
      : undefined;

    body = (
      <div className="space-y-5">
        <div>
          <ul className="grid gap-2 lg:grid-cols-3">
            {needs.map((need) => (
              <li
                key={need.key}
                className={`flex min-h-16 items-center gap-3 rounded-2xl px-3.5 py-2.5 ring-1 ${
                  need.ok ? 'bg-brand-50/40 ring-line' : 'bg-amber-500/10 ring-amber-500/40'
                }`}
              >
                {need.ok ? (
                  <Check className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
                ) : (
                  <CircleAlert className="h-5 w-5 shrink-0 text-amber-500" aria-hidden />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-muted">{need.label}</span>
                  <span className="block text-sm font-semibold text-ink">
                    {need.value ?? t('calories.plan.missing')}
                  </span>
                  {need.note ? <span className="block text-xs text-muted">{need.note}</span> : null}
                </span>
                {need.ok ? null : (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="!w-auto shrink-0"
                    onClick={need.onFill}
                  >
                    {need.action}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {low ? (
            <p className="mt-2 text-sm text-red-500">
              {t('calories.plan.low', { min: basis.minCalories.toLocaleString(language) })}
            </p>
          ) : needs.some((need) => !need.ok) ? (
            <p className="mt-2 text-xs text-muted">{t('calories.plan.missingHint')}</p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Choice
            label={t('calories.plan.period')}
            hint={period === 'month' ? t('calories.plan.monthHint') : undefined}
            options={(['week', 'month'] as const).map((value) => ({
              value,
              label: t(PERIOD_LABEL[value]),
            }))}
            value={period}
            onChange={setPeriod}
          />
          <Choice
            label={t('calories.plan.meals')}
            options={[3, 4, 5].map((value) => ({ value, label: String(value) }))}
            value={meals}
            onChange={setMeals}
          />
        </div>

        <label className="block space-y-1.5">
          <span className="block text-sm font-medium text-ink">{t('calories.plan.wishes')}</span>
          <textarea
            value={wishes}
            maxLength={WISHES_MAX}
            rows={2}
            placeholder={t('calories.plan.wishesPlaceholder')}
            className="block w-full resize-none rounded-xl bg-panel px-3 py-2.5 text-base text-ink ring-1 ring-line outline-none placeholder:text-muted focus:ring-2 focus:ring-brand-400 sm:text-sm"
            onChange={(event) => setWishes(event.target.value)}
          />
          <span className="block text-xs text-muted">{t('calories.plan.wishesHint')}</span>
        </label>

        <ErrorMessage message={buildError} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="button" disabled={low || left === 0} onClick={onBuild}>
            <Sparkles className="h-4 w-4" aria-hidden />
            {t('calories.plan.build')}
          </Button>
          {plan ? (
            <Button type="button" variant="ghost" className="!w-auto" onClick={() => setAgain(false)}>
              {t('common.cancel')}
            </Button>
          ) : null}
          <p className="text-xs text-muted">
            {left > 0
              ? t('calories.plan.left', { count: left })
              : t('calories.plan.noneLeft', {
                  date: quota.resetsAt ? endDate(quota.resetsAt.slice(0, 10), language) : '',
                })}
            {plan && left > 0 ? ` ${t('calories.plan.replaceHint')}` : null}
          </p>
        </div>
      </div>
    );
  }

  return (
    <section
      id="nutrition-plan"
      className="scroll-mt-24 space-y-4 rounded-3xl bg-panel p-5 shadow-sm ring-1 ring-line"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/12 text-brand-500">
          <UtensilsCrossed className="h-[1.125rem] w-[1.125rem]" aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-ink">{t('calories.plan.title')}</h3>
          <p className="mt-0.5 text-sm text-muted">{t('calories.plan.lead')}</p>
        </div>
      </div>
      {body}
      <p className="text-xs leading-relaxed text-muted">{t('calories.plan.note')}</p>
    </section>
  );
}

function Choice<T extends string | number>({
  label,
  hint,
  options,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-ink">{label}</p>
      <div
        role="group"
        aria-label={label}
        className="flex rounded-full bg-brand-500/[0.07] p-1 ring-1 ring-line/50"
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            className={`min-h-10 flex-1 rounded-full px-3 text-sm font-semibold transition ${
              option.value === value
                ? 'bg-brand-500 text-on-brand shadow-sm'
                : 'text-muted hover:text-ink'
            }`}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

type MenuProps = MealPlanSectionProps & {
  plan: {
    period: MealPlanPeriod;
    from: string;
    to: string;
    calorieGoal: number;
    days: PlannedDish[][];
  };
  ended: boolean;
  goalNow: number;
  onAgain: () => void;
};

function Menu({
  plan,
  ended,
  goalNow,
  onAgain,
  selectedDate,
  language,
  dayMeals,
  macrosEnabled,
}: MenuProps) {
  const { t } = useTranslation();
  const swap = useSwapDish();
  const remove = useRemoveMealPlan();
  const createMeal = useCreateMeal();
  const [confirming, setConfirming] = useState(false);
  // The menu follows the day of the page until another day is picked here.
  const [picked, setPicked] = useState<{ date: string; day: number } | null>(null);
  const day = picked?.date === selectedDate ? picked.day : menuDay(plan.from, selectedDate);
  const dishes = plan.days[day] ?? [];
  const total = dishes.reduce((sum, dish) => sum + dish.calories, 0);
  const swapping = swap.isPending ? swap.variables : null;
  const count = (value: number) => value.toLocaleString(language);

  const failed = swap.error ?? createMeal.error ?? remove.error;
  const failedKey = errorKey(failed);
  const message = failed ? (failedKey ? t(failedKey) : mutationErrorMessage(failed, t)) : undefined;
  const clearErrors = () => {
    swap.reset();
    createMeal.reset();
    remove.reset();
  };

  return (
    <div className="space-y-4">
      {ended ? (
        <p className="rounded-2xl bg-amber-500/10 px-3.5 py-2.5 text-sm text-ink ring-1 ring-amber-500/40">
          {t('calories.plan.ended', { date: endDate(plan.to, language) })}
        </p>
      ) : goalNow !== plan.calorieGoal ? (
        <p className="rounded-2xl bg-amber-500/10 px-3.5 py-2.5 text-sm text-ink ring-1 ring-amber-500/40">
          {t('calories.plan.goalChanged', { from: count(plan.calorieGoal), to: count(goalNow) })}
        </p>
      ) : null}

      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-sm font-semibold text-ink">
          {t(PERIOD_LABEL[plan.period])}
          <span className="font-normal text-muted">
            {' · '}
            {formatDayMonth(plan.from, language)} – {formatDayMonth(plan.to, language)}
          </span>
        </p>
        <p className="text-sm text-muted tabular-nums">
          {t('calories.plan.total', { total: count(total), goal: count(plan.calorieGoal) })}
        </p>
      </div>

      <div className="grid grid-cols-7 gap-1.5" role="group" aria-label={t('calories.plan.days')}>
        {plan.days.map((_, index) => {
          const [y, m, d] = shiftDateKey(plan.from, index).split('-').map(Number);
          return (
            <button
              key={index}
              type="button"
              aria-pressed={index === day}
              className={`min-h-10 min-w-0 rounded-xl text-sm font-semibold capitalize transition ${
                index === day
                  ? 'bg-brand-500 text-on-brand'
                  : 'text-muted ring-1 ring-line hover:text-ink hover:ring-brand-400'
              }`}
              onClick={() => setPicked({ date: selectedDate, day: index })}
            >
              {weekdayShort(y!, m!, d!, language)}
            </button>
          );
        })}
      </div>

      <ul className="grid gap-2 lg:grid-cols-2">
        {dishes.map((dish, index) => {
          const eaten = dayMeals.some(
            (meal) => meal.title === dish.title && meal.calories === dish.calories,
          );
          const busy = swapping?.day === day && swapping.dish === index;
          const macros = [
            ['protein', dish.protein],
            ['fat', dish.fat],
            ['carbs', dish.carbs],
          ].filter((item): item is [string, number] => item[1] !== null);
          return (
            <li
              key={`${day}-${index}`}
              className="flex flex-col gap-2 rounded-2xl bg-brand-50/40 p-3.5 ring-1 ring-line"
              aria-busy={busy}
            >
              <div className={`min-w-0 transition ${busy ? 'opacity-40' : ''}`}>
                <p className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="font-semibold text-brand-500">
                    {t(`calories.kinds.${dish.kind}`)}
                  </span>
                  <span className="shrink-0 font-semibold text-ink tabular-nums">
                    ≈ {count(dish.calories)} {t('calories.kcal')}
                  </span>
                </p>
                <p className="mt-1 text-sm font-semibold break-words text-ink">{dish.title}</p>
                {dish.portion ? (
                  <p className="mt-0.5 text-sm break-words text-muted">{dish.portion}</p>
                ) : null}
                {macrosEnabled && macros.length > 0 ? (
                  <p className="mt-1 text-xs text-muted tabular-nums">
                    {macros
                      .map(([key, value]) => `${t(`calories.macros.${key}Short`)} ${count(value)}`)
                      .join(' · ')}
                  </p>
                ) : null}
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="!w-auto"
                  disabled={eaten || busy || createMeal.isPending}
                  title={t('calories.plan.eatOn', { date: endDate(selectedDate, language) })}
                  onClick={() => {
                    clearErrors();
                    createMeal.mutate({
                      title: dish.title,
                      calories: dish.calories,
                      date: selectedDate,
                      kind: dish.kind,
                      protein: dish.protein,
                      fat: dish.fat,
                      carbs: dish.carbs,
                    });
                  }}
                >
                  {eaten ? (
                    <Check className="h-4 w-4 text-brand-500" aria-hidden />
                  ) : (
                    <Plus className="h-4 w-4 text-brand-500" aria-hidden />
                  )}
                  {t(eaten ? 'calories.plan.eaten' : 'calories.plan.eat')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="!w-auto"
                  disabled={swap.isPending}
                  onClick={() => {
                    clearErrors();
                    swap.mutate({ day, dish: index, title: dish.title });
                  }}
                >
                  <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} aria-hidden />
                  {t('calories.plan.swap')}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted">
        {t('calories.plan.eatOn', { date: endDate(selectedDate, language) })}
      </p>

      <ErrorMessage message={message} />
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-red-500/[0.07] p-3 ring-1 ring-red-500/25">
          <p className="min-w-0 flex-1 basis-60 text-sm text-ink">
            {t('calories.plan.removeConfirm')}
          </p>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="!w-auto"
            isLoading={remove.isPending}
            onClick={() => {
              clearErrors();
              remove.mutate();
            }}
          >
            {t('common.delete')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="!w-auto"
            onClick={() => setConfirming(false)}
          >
            {t('common.cancel')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={ended ? 'primary' : 'secondary'}
            className="!w-auto"
            disabled={swap.isPending}
            onClick={onAgain}
          >
            <Sparkles className={`h-4 w-4 ${ended ? '' : 'text-brand-500'}`} aria-hidden />
            {t('calories.plan.again')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="!w-auto"
            disabled={swap.isPending}
            onClick={() => setConfirming(true)}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
            {t('calories.plan.remove')}
          </Button>
        </div>
      )}
    </div>
  );
}
