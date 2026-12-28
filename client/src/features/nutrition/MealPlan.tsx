import {
  Check,
  ChevronRight,
  CircleAlert,
  LoaderCircle,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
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
import type { Meal, MealPlanBasis, MealPlanPeriod, PlannedDish } from '@/types/nutrition';
import { formatDayMonth, shiftDateKey, weekdayShort } from '@/utils/date';

const WISHES_MAX = 500;
const QUICK_WISHES = ['cheap', 'fast', 'noMeat', 'noFish', 'noDairy'] as const;
/** The weekly limit is mentioned only when it is close. */
const SHOW_LEFT_FROM = 3;
const PERIOD_LABEL = { week: 'tasks.layoutWeek', month: 'tasks.layoutMonth' } as const;
const DAY_MS = 86_400_000;
const FOOTER =
  'shrink-0 space-y-2 border-t border-line/60 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6';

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

/** Texts for what the menu still needs; without all three no menu is made. */
function missingData(basis: MealPlanBasis) {
  return [
    ...(basis.calorieGoalDefault ? (['calories.plan.needCalories'] as const) : []),
    ...(basis.currentWeightKg === null ? (['calories.plan.needWeight'] as const) : []),
    ...(basis.weightGoalKg === null ? (['calories.plan.needGoal'] as const) : []),
  ];
}

type MealPlanProps = {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  /** The day the page shows: eaten dishes are written to it. */
  selectedDate: string;
  today: string;
  language: AppLanguage;
  dayMeals: Meal[];
  macrosEnabled: boolean;
  /** Opens the calorie calculator; it can fill everything the menu needs. */
  onCalculate: (currentWeightKg: number | null) => void;
};

/** A menu from AI: a button at the top of Nutrition and the window it opens. */
export function MealPlan(props: MealPlanProps) {
  const { t } = useTranslation();
  const { open, onOpen, onClose, today, language } = props;
  const planQuery = useMealPlan();
  // Lives with the button: the menu is still being made when the window is closed.
  const build = useBuildMealPlan();
  const plan = planQuery.data?.plan ?? null;
  const ended = plan !== null && today > plan.to;
  const dishes = plan && !ended ? (plan.days[menuDay(plan.from, today)] ?? []) : [];
  const total = dishes.reduce((sum, dish) => sum + dish.calories, 0);

  return (
    <>
      <button
        id="nutrition-plan"
        type="button"
        aria-haspopup="dialog"
        className="flex w-full items-center gap-3.5 rounded-3xl bg-brand-500/10 p-4 text-left ring-1 ring-brand-500/40 transition hover:bg-brand-500/15 hover:ring-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 sm:px-5"
        onClick={onOpen}
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-500 text-on-brand">
          <UtensilsCrossed className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline gap-x-2 text-base font-semibold text-ink">
            {dishes.length > 0 ? t('calories.plan.today') : t('calories.plan.title')}
            {dishes.length > 0 ? (
              <span className="text-sm font-medium text-muted tabular-nums">
                {`≈ ${total.toLocaleString(language)} ${t('calories.kcal')}`}
              </span>
            ) : null}
          </span>
          <span className="mt-0.5 line-clamp-2 text-sm text-muted">
            {build.isPending
              ? t('calories.plan.building')
              : dishes.length > 0
                ? dishes.map((dish) => dish.title).join(' · ')
                : t('calories.plan.offer')}
          </span>
        </span>
        {build.isPending ? (
          <LoaderCircle className="h-5 w-5 shrink-0 animate-spin text-brand-500" aria-hidden />
        ) : (
          <ChevronRight className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
        )}
      </button>
      {open ? <MealPlanDialog {...props} build={build} onClose={onClose} /> : null}
    </>
  );
}

function MealPlanDialog({
  build,
  ...props
}: MealPlanProps & { build: ReturnType<typeof useBuildMealPlan> }) {
  const { t } = useTranslation();
  const { onClose } = props;
  const [again, setAgain] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => dialogRef.current?.focus({ preventScroll: true }), []);

  return createPortal(
    <div
      className="mk-overlay fixed inset-0 z-[90] flex items-center justify-center bg-ink/40 p-3 overscroll-none sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="meal-plan-title"
        className="flex max-h-full w-full max-w-2xl flex-col rounded-3xl bg-panel shadow-lg outline-none sm:max-h-[90dvh]"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
        }}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-4 pb-2 sm:px-6">
          <h2 id="meal-plan-title" className="text-lg font-semibold text-ink">
            {t('calories.plan.title')}
          </h2>
          <button
            type="button"
            aria-label={t('aiSetup.close')}
            title={t('aiSetup.close')}
            className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-muted transition hover:bg-brand-500/10 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            onClick={onClose}
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <MealPlanContent {...props} build={build} again={again} onAgainChange={setAgain} />
      </div>
    </div>,
    document.body,
  );
}

type MealPlanContentProps = Pick<
  MealPlanProps,
  'selectedDate' | 'today' | 'language' | 'dayMeals' | 'macrosEnabled' | 'onCalculate'
> & {
  build: ReturnType<typeof useBuildMealPlan>;
  /** The form is open although there is a menu already. */
  again: boolean;
  onAgainChange: (again: boolean) => void;
  initialPeriod?: MealPlanPeriod;
  /** The AI helper's topics: they stay in the window while the menu is being set up. */
  topics?: ReactNode;
  onBack?: () => void;
};

/** The scrolled part and the buttons of the menu window, shared with the AI helper. */
export function MealPlanContent({
  build,
  again,
  onAgainChange,
  initialPeriod = 'week',
  topics,
  onBack,
  ...props
}: MealPlanContentProps) {
  const { t } = useTranslation();
  const { language, today } = props;
  const planQuery = useMealPlan();
  const [period, setPeriod] = useState<MealPlanPeriod>(initialPeriod);
  const [meals, setMeals] = useState(4);
  const [wishes, setWishes] = useState('');

  const data = planQuery.data;
  const plan = data?.plan ?? null;
  const ended = plan !== null && today > plan.to;
  const setup = data !== undefined && !build.isPending && (!plan || again);
  const back = onBack && !build.isPending && (!topics || (plan !== null && !again));
  const quota = data?.quota;
  const left = quota ? Math.max(0, quota.limit - quota.used) : 0;
  const low = data ? data.basis.calorieGoal < data.basis.minCalories : false;
  const incomplete = data ? missingData(data.basis).length > 0 : false;

  const onBuild = () => {
    build.mutate(
      { period, mealsPerDay: meals, wishes: wishes.trim() },
      { onSuccess: () => onAgainChange(false) },
    );
  };

  let body: ReactNode;
  if (planQuery.isError) {
    body = (
      <div className="space-y-5">
        {topics}
        <ErrorMessage message={t('calories.plan.errors.unavailable')} />
      </div>
    );
  } else if (!data) {
    body = (
      <div className="space-y-5">
        {topics}
        <LoaderCircle className="h-5 w-5 animate-spin text-brand-500" aria-hidden />
      </div>
    );
  } else if (build.isPending) {
    body = (
      <div className="flex flex-col items-center gap-3 py-12 text-center" role="status">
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
          onAgainChange(true);
        }}
      />
    );
  } else {
    body = (
      <div className="space-y-5">
        {topics ? <Wishes value={wishes} onChange={setWishes} /> : null}
        {topics}
        <Basis basis={data.basis} language={language} onCalculate={props.onCalculate} />
        <Choice
          label={t('calories.plan.period')}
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
        {topics ? null : <Wishes value={wishes} onChange={setWishes} />}
      </div>
    );
  }

  const backButton = (
    <Button type="button" variant="secondary" className="!w-auto shrink-0" onClick={onBack}>
      {t('common.back')}
    </Button>
  );

  return (
    <>
      {/* The finished menu starts at the top. */}
      <div
        key={plan && !again && !build.isPending ? 'menu' : 'form'}
        className={`min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6 ${topics || onBack ? 'pt-4' : 'pt-1'}`}
      >
        {body}
        <p className="text-xs leading-relaxed text-muted">{t('calories.plan.note')}</p>
      </div>

      {setup && quota ? (
        <div className={FOOTER}>
          <ErrorMessage
            message={
              build.isError ? t(errorKey(build.error) ?? 'calories.plan.errors.failed') : undefined
            }
          />
          <div className="flex items-center gap-2">
            {back ? backButton : null}
            {incomplete ? (
              <Button
                type="button"
                className="flex-1"
                onClick={() => props.onCalculate(data?.basis.currentWeightKg ?? null)}
              >
                {t('calories.plan.fill')}
              </Button>
            ) : (
              <Button
                type="button"
                className="flex-1"
                disabled={low || left === 0}
                onClick={onBuild}
              >
                <Sparkles className="h-4 w-4" aria-hidden />
                {t('calories.plan.build')}
              </Button>
            )}
            {plan ? (
              <Button
                type="button"
                variant="ghost"
                className="!w-auto shrink-0"
                onClick={() => onAgainChange(false)}
              >
                {t('common.cancel')}
              </Button>
            ) : null}
          </div>
          {left === 0 ? (
            <p className="text-center text-xs text-muted">
              {t('calories.plan.noneLeft', {
                date: quota.resetsAt ? endDate(quota.resetsAt.slice(0, 10), language) : '',
              })}
            </p>
          ) : left <= SHOW_LEFT_FROM ? (
            <p className="text-center text-xs text-muted">
              {t('calories.plan.left', { count: left })}
            </p>
          ) : null}
        </div>
      ) : back ? (
        <div className={FOOTER}>{backButton}</div>
      ) : null}
    </>
  );
}

/** What the menu is made from. Whatever is missing is named, and one calculator fills it all. */
function Basis({
  basis,
  language,
  onCalculate,
}: {
  basis: MealPlanBasis;
  language: AppLanguage;
  onCalculate: (currentWeightKg: number | null) => void;
}) {
  const { t } = useTranslation();
  const low = basis.calorieGoal < basis.minCalories;
  const missing = missingData(basis);
  const list = missing.map((key) => t(key)).join(', ');
  const ok = missing.length === 0 && !low;
  const Icon = ok ? Check : CircleAlert;
  return (
    <div
      className={`flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-2xl px-3.5 py-3 ring-1 ${
        ok ? 'bg-brand-50/40 ring-line' : 'bg-amber-500/10 ring-amber-500/40'
      }`}
    >
      <Icon
        className={`h-5 w-5 shrink-0 ${ok ? 'text-brand-500' : 'text-amber-500'}`}
        aria-hidden
      />
      <div className="min-w-0 flex-1 basis-48">
        {/* The 2000 every account starts with is not this person's own number: not shown as one. */}
        {basis.calorieGoalDefault ? null : (
          <p className="text-sm font-semibold text-ink tabular-nums">
            {t('calories.plan.perDay', { kcal: basis.calorieGoal.toLocaleString(language) })}
          </p>
        )}
        {low ? (
          <p className="mt-0.5 text-sm text-red-500">
            {t('calories.plan.low', { min: basis.minCalories.toLocaleString(language) })}
          </p>
        ) : null}
        {missing.length > 0 ? (
          <p className="mt-0.5 text-sm text-ink">
            {t('calories.plan.missing', {
              // German nouns keep their capital letter.
              list: language === 'de' ? list : list.toLocaleLowerCase(language),
            })}
          </p>
        ) : null}
      </div>
      {/* While something is missing, the big button below fills it in. */}
      {missing.length > 0 ? null : (
        <Button
          type="button"
          variant={ok ? 'ghost' : 'secondary'}
          size="sm"
          className="!w-auto shrink-0"
          onClick={() => onCalculate(basis.currentWeightKg)}
        >
          {t('common.edit')}
        </Button>
      )}
    </div>
  );
}

/** Common wishes in one tap; the field below keeps them as plain words, so all can be changed. */
function Wishes({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useTranslation();
  const parts = value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-ink">{t('calories.plan.wishes')}</p>
      <div className="flex flex-wrap gap-2">
        {QUICK_WISHES.map((key) => {
          const label = t(`calories.plan.quick.${key}`);
          const on = parts.includes(label);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              className={`min-h-10 rounded-full px-3.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                on
                  ? 'bg-brand-500 text-on-brand'
                  : 'text-muted ring-1 ring-line hover:text-ink hover:ring-brand-400'
              }`}
              onClick={() =>
                onChange(
                  (on ? parts.filter((part) => part !== label) : [...parts, label])
                    .join(', ')
                    .slice(0, WISHES_MAX),
                )
              }
            >
              {label}
            </button>
          );
        })}
      </div>
      <input
        type="text"
        value={value}
        maxLength={WISHES_MAX}
        aria-label={t('calories.plan.wishes')}
        placeholder={t('calories.plan.wishesPlaceholder')}
        className="block min-h-11 w-full rounded-xl bg-panel px-3 text-base text-ink ring-1 ring-line outline-none placeholder:text-muted focus:ring-2 focus:ring-brand-400 sm:text-sm"
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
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
    </div>
  );
}

type MenuProps = Pick<MealPlanProps, 'selectedDate' | 'language' | 'dayMeals' | 'macrosEnabled'> & {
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

      <ul className="grid gap-2 sm:grid-cols-2">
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
