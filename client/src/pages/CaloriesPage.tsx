import { ChevronDown, Droplet, Flame, Footprints, Scale, Smartphone, Target, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { ApiError } from '@/api/client';
import { Calendar, type DayMeter } from '@/components/Calendar';
import { WaterGlasses } from '@/components/nutrition/WaterGlasses';
import { ReminderControl } from '@/components/reminders/ReminderControl';
import { WeightTrendChart } from '@/components/nutrition/WeightTrendChart';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Input } from '@/components/ui/Input';
import { Loader } from '@/components/ui/Loader';
import { mutationErrorMessage, isProAccount } from '@/features/billing/planLimit';
import { PlanRemain } from '@/components/billing/PlanRemain';
import { ClearDialog } from '@/features/clear/ClearDialog';
import { CalorieHelperDialog } from '@/features/nutrition/CalorieHelperDialog';
import { NutritionSourcesSection } from '@/features/nutrition/NutritionSources';
import { MacroTotals } from '@/features/nutrition/MacroTotals';
import { MealMacrosFields, emptyMacroDraft, parseMacroDraft, type MacroDraft } from '@/features/nutrition/MealMacrosFields';
import { FoodScanMeal } from '@/features/nutrition/FoodScanMeal';
import { MealKindPicker } from '@/features/nutrition/MealKindPicker';
import { MealPlan } from '@/features/nutrition/MealPlan';
import { MealRow } from '@/features/nutrition/MealRow';
import { StepsCheck } from '@/features/nutrition/StepsCheck';
import { StepsProgress } from '@/features/nutrition/StepsProgress';
import { stepsReachedByCount } from '@/features/nutrition/steps';
import { APP_STORE_URL, googlePlayUrl } from '@/config/mobileApp';
import { canTrackSteps, StepsMonthGrid } from '@/features/nutrition/StepsMonthGrid';
import { type MealKind } from '@/features/nutrition/mealKinds';
import { useAuth } from '@/features/auth/useAuth';
import {
  useCreateMeal,
  useDeleteMeal,
  useNutritionPeriod,
  useSetSteps,
  useSetWater,
  useSetWeight,
  useUpdateNutritionSettings,
} from '@/features/nutrition/useNutrition';
import type { CalendarDaySummary } from '@/types/calendar';
import { useAccountToday, useTodayRollover } from '@/features/time/useAccountToday';
import { dateKeyInZone, formatDateLong } from '@/utils/date';
import { DaySummary, type DaySummaryItem } from '@/features/nutrition/DaySummary';
import { NutritionGoalsDialog, type GoalsPatch } from '@/features/nutrition/NutritionGoalsDialog';
import type { AppLanguage } from '@/i18n';

function formatKg(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1);
}

function parseKg(value: string): number | null {
  const parsed = Number(value.trim().replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed < 20 || parsed > 400) return null;
  return Math.round(parsed * 10) / 10;
}

function yearMonthKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function CaloriesPage() {
  const { t, i18n } = useTranslation();
  const language = ((i18n.resolvedLanguage ?? i18n.language).split('-')[0] ?? 'en') as AppLanguage;
  const { user } = useAuth();
  const pro = isProAccount(user);
  const { today: accountToday, timeZone, year: accountYear, month: accountMonth } = useAccountToday();
  const [year, setYear] = useState(accountYear);
  const [month, setMonth] = useState(accountMonth);
  const [selectedDate, setSelectedDate] = useState(accountToday);
  // At midnight, move along only if the user was still looking at the old "today".
  useTodayRollover(accountToday, (previous, next) => {
    if (selectedDate !== previous) return;
    setSelectedDate(next);
    setYear(Number(next.slice(0, 4)));
    setMonth(Number(next.slice(5, 7)));
  });
  const [title, setTitle] = useState('');
  const [kcal, setKcal] = useState('');
  const [mealKind, setMealKind] = useState<MealKind | null>(null);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [goalsError, setGoalsError] = useState<string | null>(null);
  const [stepsMonthOpen, setStepsMonthOpen] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [helperOpen, setHelperOpen] = useState(false);
  const [macroDraft, setMacroDraft] = useState<MacroDraft>(() => emptyMacroDraft());

  const periodQuery = useNutritionPeriod(year, month);
  const updateSettings = useUpdateNutritionSettings();
  const createMeal = useCreateMeal();
  const deleteMeal = useDeleteMeal();
  const setWater = useSetWater();
  const setSteps = useSetSteps();
  const setWeight = useSetWeight();

  // Keep the selected day inside the shown month (adjusted during render, before paint).
  {
    const [y, m] = selectedDate.split('-').map(Number);
    if (y !== year || m !== month) {
      setSelectedDate(`${year}-${String(month).padStart(2, '0')}-01`);
    }
  }

  // A water reminder opens the page right at the water card, the AI helper opens the menu window.
  const { hash, key: visit } = useLocation();
  const toCard = hash === '#nutrition-water' ? hash.slice(1) : null;
  const [planOpen, setPlanOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [planVisit, setPlanVisit] = useState<string | null>(null);
  if (hash === '#nutrition-plan' && planVisit !== visit) {
    setPlanVisit(visit);
    setPlanOpen(true);
  }
  /** The calculator was opened from the menu window: back there afterwards. */
  const [planCalc, setPlanCalc] = useState<{ currentWeightKg: number | null } | null>(null);
  const loaded = periodQuery.data !== undefined;
  useEffect(() => {
    if (!toCard || !loaded) return undefined;
    // After the page's own jump to the top and its entrance animation.
    const timer = window.setTimeout(
      () => document.getElementById(toCard)?.scrollIntoView({ behavior: 'smooth' }),
      400,
    );
    return () => window.clearTimeout(timer);
  }, [toCard, visit, loaded]);

  // Re-seed the weight input from the logged value when the data or the selected day changes.
  const [weightSeededFrom, setWeightSeededFrom] = useState<{ data: typeof periodQuery.data; date: string } | null>(null);
  if (weightSeededFrom?.data !== periodQuery.data || weightSeededFrom?.date !== selectedDate) {
    setWeightSeededFrom({ data: periodQuery.data, date: selectedDate });
    const logged = periodQuery.data?.weight?.find((row) => row.date === selectedDate)?.kg;
    setWeightInput(logged == null ? '' : formatKg(logged));
  }

  if (periodQuery.isLoading) return <Loader />;
  if (periodQuery.isError || !periodQuery.data) {
    const unavailable =
      periodQuery.error instanceof ApiError &&
      (periodQuery.error.status === 404 || periodQuery.error.code === 'NUTRITION_UNAVAILABLE');
    return (
      <div className="space-y-6">
        <section>
          <h1 className="text-2xl font-semibold text-ink">{t('calories.title')}</h1>
          <PlanRemain feature="meals" />
        </section>
        <ErrorMessage
          message={unavailable ? t('calories.errors.unavailable') : t('auth.errors.generic')}
        />
      </div>
    );
  }

  const { settings, meals, water, days } = periodQuery.data;
  const weight = periodQuery.data.weight ?? [];
  const stepsDays = periodQuery.data.steps ?? [];
  const weightAvg = periodQuery.data.weightAvg ?? null;
  const dayMeals = meals.filter((meal) => meal.date === selectedDate);
  const eaten = dayMeals.reduce((sum, meal) => sum + meal.calories, 0);
  const glasses = water.find((row) => row.date === selectedDate)?.glasses ?? 0;
  const stepsGoal = settings.stepsGoal ?? 10000;
  const stepsRow = stepsDays.find((row) => row.date === selectedDate);
  const stepsDone = stepsRow?.done ?? false;
  const stepsByCount = stepsRow ? stepsReachedByCount(stepsRow, stepsGoal) : false;
  const stepsCountDates = new Set(
    stepsDays.filter((row) => stepsReachedByCount(row, stepsGoal)).map((row) => row.date),
  );
  const todayKey = accountToday;
  const joinKey = user?.createdAt ? dateKeyInZone(new Date(user.createdAt), timeZone) : todayKey;
  const daysInMonth = new Date(year, month, 0).getDate();
  const viewingCurrentMonth = todayKey.startsWith(`${yearMonthKey(year, month)}-`);
  const todayDay = Number(todayKey.slice(8, 10));
  const stepsDoneDates = new Set(stepsDays.filter((row) => row.done).map((row) => row.date));
  const stepsMonthDone = stepsDoneDates.size;
  const stepsLocked = !canTrackSteps(selectedDate, joinKey, todayKey);
  const dayWeight = weight.find((row) => row.date === selectedDate)?.kg ?? null;
  const overeating = eaten > settings.calorieGoal;
  const macrosEnabled = settings.macrosEnabled ?? false;
  const remaining = settings.calorieGoal - eaten;
  const caloriePercent = Math.min(100, Math.round((eaten / Math.max(settings.calorieGoal, 1)) * 100));
  const waterPercent = Math.min(100, Math.round((glasses / Math.max(settings.waterGoal, 1)) * 100));

  const stepsTotal = (stepsRow?.deviceCount ?? 0) + (stepsRow?.extraSteps ?? 0);
  const formatCount = (value: number) => value.toLocaleString(language);
  const summaryItems: DaySummaryItem[] = [
    {
      key: 'calories',
      icon: Flame,
      label: t('calories.caloriesTitle'),
      value: formatCount(eaten),
      sub: `/ ${formatCount(settings.calorieGoal)} ${t('calories.kcal')}`,
      percent: caloriePercent,
      over: overeating,
      target: 'nutrition-calories',
    },
    {
      key: 'water',
      icon: Droplet,
      label: t('calories.waterTitle'),
      value: String(glasses),
      sub: `/ ${settings.waterGoal} ${t('calories.glasses')}`,
      percent: waterPercent,
      done: glasses >= settings.waterGoal,
      target: 'nutrition-water',
    },
    {
      key: 'steps',
      icon: Footprints,
      label: t('calories.stepsTitle'),
      value: formatCount(stepsTotal),
      sub: `/ ${formatCount(stepsGoal)}`,
      percent: stepsDone ? 100 : Math.min(100, Math.round((stepsTotal / Math.max(stepsGoal, 1)) * 100)),
      done: stepsDone,
      target: 'nutrition-steps',
    },
    {
      key: 'weight',
      icon: Scale,
      label: t('calories.weightTitle'),
      value: dayWeight == null ? '—' : formatKg(dayWeight),
      sub:
        settings.weightGoal == null
          ? t('calories.kg')
          : `${t('calories.kg')} → ${formatKg(settings.weightGoal)}`,
      percent: null,
      target: 'nutrition-weight',
    },
  ];

  const calendarDays: CalendarDaySummary[] = days.map((day) => {
    const marked = day.mealCount > 0 || day.weightKg != null;
    return {
      date: day.date,
      total: day.mealCount > 0 ? day.mealCount : marked ? 1 : 0,
      overdue: day.overeating ? 1 : 0,
      completed: !day.overeating && marked ? Math.max(day.mealCount, 1) : 0,
      pending: 0,
      skipped: 0,
    };
  });

  // Calories vs goal for each day of the week strip.
  const calorieMeters: Record<string, DayMeter> = Object.fromEntries(
    days.map((day) => [
      day.date,
      {
        percent: Math.round((day.calories / Math.max(settings.calorieGoal, 1)) * 100),
        over: day.overeating,
        value: day.calories > 0 ? formatCount(day.calories) : undefined,
        unit: t('calories.kcal'),
      },
    ]),
  );

  const onSaveGoals = async (patch: GoalsPatch) => {
    setGoalsError(null);
    try {
      await updateSettings.mutateAsync(patch);
      setGoalsOpen(false);
    } catch {
      setGoalsError(t('auth.errors.generic'));
    }
  };

  const closePlan = () => {
    setPlanOpen(false);
    // Reloading the page must not open the window again.
    if (window.location.hash === '#nutrition-plan') {
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
    document.getElementById('nutrition-plan')?.focus({ preventScroll: true });
  };

  const closeHelper = () => {
    setHelperOpen(false);
    if (planCalc) setPlanOpen(true);
    setPlanCalc(null);
  };

  const openGoals = () => {
    setGoalsError(null);
    setGoalsOpen(true);
  };

  const onAddMeal = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const calories = Number(kcal);
    if (!title.trim()) {
      setFormError(t('calories.errors.title'));
      return;
    }
    if (!Number.isFinite(calories) || calories < 1) {
      setFormError(t('calories.errors.calories'));
      return;
    }
    if (pro && !mealKind) {
      setFormError(t('calories.errors.kind'));
      return;
    }
    const macros = macrosEnabled ? parseMacroDraft(macroDraft) : { protein: null, fat: null, carbs: null };
    if (!macros) {
      setFormError(t('calories.macros.invalid'));
      return;
    }
    try {
      await createMeal.mutateAsync({
        title: title.trim(),
        calories,
        date: selectedDate,
        ...(mealKind ? { kind: mealKind } : {}),
        ...(macros.protein == null ? {} : { protein: macros.protein }),
        ...(macros.fat == null ? {} : { fat: macros.fat }),
        ...(macros.carbs == null ? {} : { carbs: macros.carbs }),
      });
      setTitle('');
      setKcal('');
      setMealKind(null);
      setMacroDraft(emptyMacroDraft());
    } catch (error) {
      setFormError(mutationErrorMessage(error, t));
    }
  };

  const onToggleMacros = async () => {
    setFormError(null);
    try {
      await updateSettings.mutateAsync({ macrosEnabled: !macrosEnabled });
    } catch {
      setFormError(t('auth.errors.generic'));
    }
  };

  const onApplyHelper = async (calories: number, targetWeightKg: number, weightKg: number) => {
    setFormError(null);
    try {
      await updateSettings.mutateAsync({ calorieGoal: calories, weightGoal: targetWeightKg });
      // The menu asked for the weight too and there is none yet: it was just typed in.
      if (planCalc && planCalc.currentWeightKg === null) {
        await setWeight.mutateAsync({ date: accountToday, kg: weightKg });
      }
      closeHelper();
    } catch {
      setFormError(t('auth.errors.generic'));
    }
  };

  const onDeleteMeal = async (id: string) => {
    setBusyId(id);
    setFormError(null);
    try {
      await deleteMeal.mutateAsync(id);
    } catch {
      setFormError(t('auth.errors.generic'));
    } finally {
      setBusyId(null);
    }
  };

  const onSaveWeight = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const kg = parseKg(weightInput);
    if (kg == null) {
      setFormError(t('calories.errors.weight'));
      return;
    }
    try {
      await setWeight.mutateAsync({ date: selectedDate, kg });
    } catch {
      setFormError(t('auth.errors.generic'));
    }
  };

  const onWaterChange = async (next: number) => {
    setFormError(null);
    try {
      await setWater.mutateAsync({ date: selectedDate, glasses: next });
    } catch {
      setFormError(t('auth.errors.generic'));
    }
  };

  const onStepsChange = async (date: string, done: boolean) => {
    setFormError(null);
    try {
      await setSteps.mutateAsync({ date, done });
    } catch {
      setFormError(t('auth.errors.generic'));
    }
  };

  const onExtraStepsChange = async (date: string, extraSteps: number) => {
    setFormError(null);
    try {
      await setSteps.mutateAsync({ date, extraSteps });
    } catch {
      setFormError(t('auth.errors.generic'));
    }
  };

  return (
    <div className="space-y-6">
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h1 className="text-2xl font-semibold text-ink">{t('calories.title')}</h1>
          {/* Health numbers need their sources within easy reach (App Store 1.4.1, same on the web). */}
          <span className="flex items-baseline gap-5">
            <button
              type="button"
              className="min-h-9 text-sm font-semibold text-brand-500 hover:text-brand-400"
              onClick={() => setClearOpen(true)}
            >
              {t('clear.open')}
            </button>
            <a href="#nutrition-sources" className="text-sm font-semibold text-brand-500 no-underline hover:text-brand-400">
              {t('calories.sources.jump')}
            </a>
          </span>
          {clearOpen ? (
            <ClearDialog
              initialSections={['food', 'menu']}
              initialDate={selectedDate}
              onClose={() => setClearOpen(false)}
            />
          ) : null}
        </div>
        <PlanRemain feature="meals" />
      </section>

      <MealPlan
        open={planOpen}
        onOpen={() => setPlanOpen(true)}
        onClose={closePlan}
        selectedDate={selectedDate}
        today={accountToday}
        language={language}
        dayMeals={dayMeals}
        macrosEnabled={macrosEnabled}
        onCalculate={(currentWeightKg) => {
          setPlanOpen(false);
          setPlanCalc({ currentWeightKg });
          setHelperOpen(true);
        }}
      />

      <div data-tour-id="nutrition-calendar" className="min-w-0">
      <Calendar
        compact
        year={year}
        month={month}
        selectedDate={selectedDate}
        days={calendarDays}
        meters={calorieMeters}
        weekFooter={(dates) => {
          const logged = days.filter((day) => dates.includes(day.date) && day.calories > 0);
          const average = logged.length
            ? Math.round(logged.reduce((sum, day) => sum + day.calories, 0) / logged.length)
            : null;
          const onGoal = logged.filter((day) => !day.overeating).length;
          const stats = [
            { key: 'avg', label: t('calories.weekAverage'), value: average == null ? '—' : formatCount(average), unit: average == null ? null : t('calories.kcal') },
            { key: 'goal', label: t('calories.statGoal'), value: formatCount(settings.calorieGoal), unit: t('calories.kcal') },
            { key: 'ok', label: t('calories.weekOnGoal'), value: logged.length ? `${onGoal} / ${logged.length}` : '—', unit: null },
          ];
          return (
            <dl className="grid grid-cols-3 gap-2 text-center sm:flex sm:items-baseline sm:justify-center sm:gap-x-10 sm:text-left">
              {stats.map((stat) => (
                <div key={stat.key} className="min-w-0 sm:flex sm:items-baseline sm:gap-2">
                  <dt className="truncate text-[0.6875rem] font-medium text-muted sm:text-xs">{stat.label}</dt>
                  <dd className="text-sm font-semibold tabular-nums text-ink">
                    {stat.value}
                    {stat.unit ? <span className="ml-1 text-xs font-medium text-muted">{stat.unit}</span> : null}
                  </dd>
                </div>
              ))}
            </dl>
          );
        }}
        onMonthChange={(nextYear, nextMonth) => {
          setYear(nextYear);
          setMonth(nextMonth);
          const today = accountToday;
          const [todayYear, todayMonth] = today.split('-').map(Number);
          if (todayYear === nextYear && todayMonth === nextMonth) {
            setSelectedDate(today);
          }
        }}
        onSelectDate={setSelectedDate}
      />
      </div>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-ink">
              {t('calories.dayTitle', { date: formatDateLong(selectedDate, language) })}
            </h2>
            {overeating ? <Badge tone="danger">{t('calories.overeating')}</Badge> : null}
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={openGoals} data-tour-id="nutrition-goals">
            <Target className="h-4 w-4 text-brand-500" aria-hidden />
            {t('calories.goalsOpen')}
          </Button>
        </div>

        <DaySummary items={summaryItems} />

        <div className="grid items-start gap-4 xl:grid-cols-2">
          <section id="nutrition-calories" className="scroll-mt-24 space-y-4 rounded-3xl bg-panel p-5 shadow-sm ring-1 ring-line">
            <CardTitle icon={Flame} title={t('calories.caloriesTitle')} />

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {[
                { label: t('calories.statEaten'), value: `${eaten} ${t('calories.kcal')}` },
                { label: t('calories.statGoal'), value: `${settings.calorieGoal} ${t('calories.kcal')}` },
                {
                  label: overeating ? t('calories.statOver') : t('calories.statLeft'),
                  value: `${Math.abs(remaining)} ${t('calories.kcal')}`,
                },
              ].map((card) => (
                <div key={card.label} className="min-w-0 rounded-2xl bg-brand-50/40 p-3 ring-1 ring-line">
                  <p className="truncate text-[0.6875rem] font-medium tracking-wide text-muted uppercase">{card.label}</p>
                  <p className="mt-1 text-sm font-semibold text-ink sm:text-base">{card.value}</p>
                </div>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-muted">{t('calories.progress')}</span>
                <span className={overeating ? 'font-semibold text-red-500' : 'font-semibold text-ink'}>
                  {eaten} / {settings.calorieGoal} {t('calories.kcal')}
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-line/70">
                <div
                  className={`h-full rounded-full ${overeating ? 'bg-red-500' : 'bg-brand-500'}`}
                  style={{ width: `${caloriePercent}%` }}
                />
              </div>
            </div>

            <div data-tour-id="nutrition-macros" className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink">{t('calories.macros.title')}</p>
                <button
                  type="button"
                  role="switch"
                  aria-checked={macrosEnabled}
                  disabled={updateSettings.isPending}
                  className={`inline-flex min-h-8 shrink-0 items-center gap-2 rounded-full px-2.5 text-xs font-semibold transition touch-manipulation disabled:opacity-50 ${
                    macrosEnabled
                      ? 'bg-brand-500 text-on-brand'
                      : 'text-muted ring-1 ring-line/70 hover:text-ink'
                  }`}
                  onClick={() => void onToggleMacros()}
                >
                  {macrosEnabled ? t('calories.macros.on') : t('calories.macros.off')}
                </button>
              </div>
              {macrosEnabled ? (
                <MacroTotals meals={dayMeals} />
              ) : (
                <p className="text-xs text-muted">{t('calories.macros.offHint')}</p>
              )}
            </div>

            <div data-tour-id="nutrition-add" className="border-t border-line pt-4">
              <h4 className="text-sm font-semibold text-ink">{t('calories.addMeal')}</h4>
              <div className="mt-3">
                <FoodScanMeal date={selectedDate} macrosEnabled={macrosEnabled} />
              </div>
              <div className="mt-3">
                <MealKindPicker value={mealKind} pro={pro} onChange={setMealKind} />
              </div>
              <form className="mt-3 space-y-3" onSubmit={(event) => void onAddMeal(event)}>
                <div className="grid gap-3 sm:grid-cols-[1fr_8.75rem_auto]">
                  <Input
                    label={t('calories.mealTitle')}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder={t('calories.mealPlaceholder')}
                    autoComplete="off"
                  />
                  <Input
                    label={t('calories.mealCalories')}
                    type="number"
                    min="1"
                    max="10000"
                    value={kcal}
                    onChange={(event) => setKcal(event.target.value)}
                  />
                  <div className="flex items-end">
                    <Button type="submit" isLoading={createMeal.isPending} className="w-full sm:w-auto">
                      {t('calories.saveMeal')}
                    </Button>
                  </div>
                </div>
                {macrosEnabled ? (
                  <MealMacrosFields idPrefix="meal-macros" value={macroDraft} onChange={setMacroDraft} />
                ) : null}
              </form>
            </div>

            <ul className="space-y-2">
              {dayMeals.length === 0 ? (
                <li className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
                  {t('calories.emptyMeals')}
                </li>
              ) : (
                dayMeals.map((meal) => (
                  <MealRow
                    key={meal.id}
                    meal={meal}
                    busy={busyId === meal.id || deleteMeal.isPending}
                    showMacros={macrosEnabled}
                    onDelete={(id) => void onDeleteMeal(id)}
                  />
                ))
              )}
            </ul>
          </section>

          {/* Tablets: water and steps side by side; desktop: stacked next to calories. */}
          <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-1">
            <section id="nutrition-water" className="scroll-mt-24 space-y-4 rounded-3xl bg-panel p-5 shadow-sm ring-1 ring-line">
              <CardTitle icon={Droplet} title={t('calories.waterTitle')} hint={t('calories.waterHint')} />
              <div>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-muted">{t('calories.waterProgress')}</span>
                  <span className="font-semibold text-ink">
                    {glasses} / {settings.waterGoal} {t('calories.glasses')}
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-line/70">
                  <div className="h-full rounded-full bg-brand-500" style={{ width: `${waterPercent}%` }} />
                </div>
              </div>
              <WaterGlasses
                glasses={glasses}
                goal={settings.waterGoal}
                disabled={setWater.isPending}
                onChange={(next) => void onWaterChange(next)}
              />
              <div className="border-t border-line/70 pt-3">
                <ReminderControl kind="water" />
              </div>
            </section>

            <section id="nutrition-steps" className="scroll-mt-24 space-y-4 rounded-3xl bg-panel p-5 shadow-sm ring-1 ring-line">
              <CardTitle icon={Footprints} title={t('calories.stepsTitle')} />

              {/* A quiet note, not an ad: plain text links instead of store badges. */}
              <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
                <Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden />
                <span className="min-w-0">
                  {t('calories.stepsAppOnly')}{' '}
                  <a
                    href={APP_STORE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold whitespace-nowrap text-brand-500 hover:underline"
                  >
                    App Store
                  </a>
                  <span aria-hidden> · </span>
                  <a
                    href={googlePlayUrl('steps', language)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold whitespace-nowrap text-brand-500 hover:underline"
                  >
                    Google Play
                  </a>
                </span>
              </p>

              {!stepsLocked ? (
                <StepsProgress
                  key={selectedDate}
                  goal={stepsGoal}
                  deviceCount={stepsRow?.deviceCount ?? null}
                  extraSteps={stepsRow?.extraSteps ?? 0}
                  disabled={setSteps.isPending}
                  onSetExtra={(extraSteps) => void onExtraStepsChange(selectedDate, extraSteps)}
                />
              ) : null}

              <StepsCheck
                done={stepsDone}
                goal={stepsGoal}
                disabled={setSteps.isPending || stepsLocked || stepsByCount}
                label={t('calories.stepsCheck')}
                hint={stepsByCount ? t('calories.stepsAutoMet') : t('calories.stepsGoal')}
                onChange={(done) => void onStepsChange(selectedDate, done)}
              />

              <div className="border-t border-line pt-3">
                <button
                  type="button"
                  aria-expanded={stepsMonthOpen}
                  aria-controls="steps-month"
                  className="flex w-full items-center gap-3 rounded-xl text-left touch-manipulation"
                  onClick={() => setStepsMonthOpen((value) => !value)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold tabular-nums text-ink">
                      {t('calories.stepsMarked', { count: stepsMonthDone })}
                    </span>
                    <span className="block text-xs text-muted">
                      {viewingCurrentMonth
                        ? t('calories.stepsDayOfMonth', { day: todayDay, days: daysInMonth })
                        : t('calories.stepsMonthLength', { days: daysInMonth })}
                    </span>
                  </span>
                  <span className="text-sm font-semibold text-brand-500">
                    {stepsMonthOpen ? t('calories.stepsMonthHide') : t('calories.stepsMonthShow')}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-brand-500 transition ${stepsMonthOpen ? 'rotate-180' : ''}`}
                    aria-hidden
                  />
                </button>
                {stepsMonthOpen ? (
                  <div id="steps-month" className="mt-3">
                    <StepsMonthGrid
                      year={year}
                      month={month}
                      today={todayKey}
                      startedOn={joinKey}
                      doneDates={stepsDoneDates}
                      lockedDates={stepsCountDates}
                      disabled={setSteps.isPending}
                      onToggle={(date, done) => void onStepsChange(date, done)}
                    />
                  </div>
                ) : null}
              </div>
            </section>
          </div>
        </div>

        <section id="nutrition-weight" className="scroll-mt-24 space-y-4 rounded-3xl bg-panel p-5 shadow-sm ring-1 ring-line">
          <CardTitle icon={Scale} title={t('calories.weightTitle')} hint={t('calories.weightGuide')} />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              {
                label: t('calories.weightToday'),
                value: dayWeight == null ? '—' : `${formatKg(dayWeight)} ${t('calories.kg')}`,
              },
              {
                label: t('calories.statAvg'),
                value: weightAvg == null ? '—' : `${formatKg(weightAvg)} ${t('calories.kg')}`,
              },
              {
                label: t('calories.statTarget'),
                value:
                  settings.weightGoal == null
                    ? '—'
                    : `${formatKg(settings.weightGoal)} ${t('calories.kg')}`,
              },
              (() => {
                if (dayWeight == null || settings.weightGoal == null) {
                  return { label: t('calories.statLeft'), value: '—' };
                }
                const delta = Number(formatKg(dayWeight - settings.weightGoal));
                if (Math.abs(delta) < 0.05) {
                  return { label: t('calories.statOnTarget'), value: `0 ${t('calories.kg')}` };
                }
                return {
                  label: delta > 0 ? t('calories.statToLose') : t('calories.statToGain'),
                  value: `${formatKg(Math.abs(delta))} ${t('calories.kg')}`,
                };
              })(),
            ].map((card) => (
              <div key={card.label} className="min-w-0 rounded-2xl bg-brand-50/40 p-3 ring-1 ring-line">
                <p className="truncate text-[0.6875rem] font-medium tracking-wide text-muted uppercase">{card.label}</p>
                <p className="mt-1 text-sm font-semibold text-ink sm:text-base">{card.value}</p>
              </div>
            ))}
          </div>

          <WeightTrendChart
            points={periodQuery.data.weightTrend ?? weight}
            selectedDate={selectedDate}
            year={year}
            month={month}
            goalKg={settings.weightGoal}
            onSelectDate={setSelectedDate}
          />

          <form className="max-w-xl" onSubmit={(event) => void onSaveWeight(event)}>
            <Input
              label={t('calories.weightToday')}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={weightInput}
              onChange={(event) => setWeightInput(event.target.value)}
              placeholder="84.1"
              hint={t('calories.weightDecimalHint')}
              action={
                <Button type="submit" isLoading={setWeight.isPending} className="w-full sm:!w-44">
                  {t('calories.saveWeight')}
                </Button>
              }
            />
          </form>
        </section>

        <ErrorMessage message={formError ?? undefined} />
      </section>

      <NutritionSourcesSection />

      <NutritionGoalsDialog
        open={goalsOpen}
        settings={settings}
        saving={updateSettings.isPending}
        error={goalsError}
        onClose={() => setGoalsOpen(false)}
        onSave={(patch) => void onSaveGoals(patch)}
        onOpenHelper={() => {
          setGoalsOpen(false);
          setHelperOpen(true);
        }}
      />

      <CalorieHelperDialog
        open={helperOpen}
        settings={settings}
        currentWeightKg={dayWeight ?? planCalc?.currentWeightKg ?? null}
        applying={updateSettings.isPending || setWeight.isPending}
        onClose={closeHelper}
        onApply={(calories, targetWeightKg, weightKg) =>
          void onApplyHelper(calories, targetWeightKg, weightKg)
        }
      />
    </div>
  );
}

function CardTitle({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint?: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/12 text-brand-500">
        <Icon className="h-[1.125rem] w-[1.125rem]" aria-hidden />
      </span>
      <div className="min-w-0">
        <h3 className="text-base font-semibold text-ink">{title}</h3>
        {hint ? <p className="mt-0.5 text-sm text-muted">{hint}</p> : null}
      </div>
    </div>
  );
}
