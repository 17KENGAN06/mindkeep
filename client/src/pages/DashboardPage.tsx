import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  Gauge,
  Check,
  CheckCircle2,
  ChevronRight,
  Coffee,
  Cookie,
  Droplets,
  Flag,
  Flame,
  NotebookPen,
  Quote,
  Plus,
  GraduationCap,
  Repeat,
  Soup,
  Timer,
  Utensils,
  UtensilsCrossed,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useId, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlanChip } from '@/components/billing/PlanChip';
import { WaterGlasses } from '@/components/nutrition/WaterGlasses';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Loader } from '@/components/ui/Loader';
import { userHasModule } from '@/config/appModules';
import { useAuth } from '@/features/auth/useAuth';
import { currencyLabel } from '@/features/finance/currencies';
import {
  currentPeriodDefaults,
  formatSignedMoney,
  summarizeByCurrency,
} from '@/features/finance/financeUtils';
import { useFinanceSummary } from '@/features/finance/useFinance';
import { useNutritionPeriod, useSetWater } from '@/features/nutrition/useNutrition';
import { useRhythmPeriod } from '@/features/rhythm/useRhythm';
import {
  useActivityStatistics,
  useDashboardStatistics,
} from '@/features/statistics/useStatistics';
import {
  useCreateDailyTask,
  useDailyTasksPeriod,
  useUpdateDailyTask,
} from '@/features/tasks/useDailyTasks';
import { mutationErrorMessage } from '@/features/billing/planLimit';
import { FocusButton } from '@/components/focus/FocusTaskParts';
import { sortDailyTasks } from '@/components/tasks/DailyTaskList';
import { TaskInside } from '@/components/tasks/TaskInside';
import { TaskDialog } from '@/features/tasks/TaskDialog';
import type { AppLanguage } from '@/i18n';
import type { DailyTask } from '@/types/dailyTask';
import type { Meal } from '@/types/nutrition';
import { TimezoneSuggestion } from '@/components/TimezoneSuggestion';
import { useAccountToday } from '@/features/time/useAccountToday';
import { formatDate, lastNKeysFrom } from '@/utils/date';
import { firstName } from '@/utils/name';
import { buttonClasses } from '@/components/ui/Button';
import { AiSetupCard } from '@/features/aiSetup/AiSetupCard';
import { StartCard } from '@/components/dashboard/StartCard';
import { TodayWeatherCard } from '@/components/diary/TodayWeatherCard';
import { OverloadNotice } from '@/components/diary/OverloadNotice';

type WeekTab = 'tasks' | 'reviews';

const NEW_ACCOUNT_MS = 14 * 24 * 60 * 60 * 1000;

const MEAL_ICONS: Record<NonNullable<Meal['kind']>, LucideIcon> = {
  breakfast: Coffee,
  lunch: Soup,
  dinner: UtensilsCrossed,
  snack: Cookie,
  extra: Utensils,
};

function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(100, Math.round(value));
}

const GAUGE_RADIUS = 62;
const GAUGE_LENGTH = 2 * Math.PI * GAUGE_RADIUS;
/** The ring is open at the bottom: three quarters of a circle. */
const GAUGE_ARC = GAUGE_LENGTH * 0.75;

function CalorieGauge({
  value,
  goal,
  unit,
  over,
}: {
  value: number;
  goal: number;
  unit: string;
  over: boolean;
}) {
  const gradientId = useId();
  const share = Math.min(1, value / Math.max(goal, 1));
  const ring = {
    cx: 80,
    cy: 80,
    r: GAUGE_RADIUS,
    fill: 'none',
    strokeWidth: 9,
    strokeLinecap: 'round',
    transform: 'rotate(135 80 80)',
  } as const;

  return (
    <div className="relative h-40 w-40 shrink-0">
      <svg viewBox="0 0 160 160" className="h-full w-full" aria-hidden>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="var(--app-brand-700)" />
            <stop offset="1" stopColor="var(--app-brand-500)" />
          </linearGradient>
        </defs>
        <circle
          {...ring}
          stroke="color-mix(in oklab, var(--app-line) 75%, transparent)"
          strokeDasharray={`${GAUGE_ARC} ${GAUGE_LENGTH}`}
        />
        {value > 0 ? (
          <circle
            {...ring}
            stroke={over ? '#ef4444' : `url(#${gradientId})`}
            strokeDasharray={`${GAUGE_ARC * share} ${GAUGE_LENGTH}`}
          />
        ) : null}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pb-1">
        <Flame className="h-4 w-4 text-muted" aria-hidden />
        <p className="mt-1 text-lg leading-tight font-semibold tabular-nums text-ink">
          {value} <span className="text-muted">/</span> {goal}
        </p>
        <p className="text-xs text-muted">{unit}</p>
      </div>
    </div>
  );
}

function TodayProgressRow({
  icon,
  title,
  valueText,
  percent,
  to,
}: {
  icon: ReactNode;
  title: string;
  valueText: string;
  percent: number;
  /** The section the row opens. */
  to: string;
}) {
  const safe = clampPercent(percent);
  return (
    <Link
      to={to}
      className="group/row -mx-2 flex items-center gap-3.5 rounded-2xl px-2 py-3.5 no-underline transition hover:bg-brand-500/[0.05]"
    >
      <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-muted ring-1 ring-line">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="text-sm text-muted">{title}</p>
          <p className="shrink-0 text-sm font-semibold tabular-nums text-ink">{valueText}</p>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-brand-500 transition-all"
            style={{ width: `${safe}%` }}
          />
        </div>
      </div>
      <p className="w-11 shrink-0 text-right text-sm font-semibold tabular-nums text-ink">{safe}%</p>
      <ChevronRight
        className="-ml-1 hidden h-4 w-4 shrink-0 text-muted opacity-0 transition group-hover/row:opacity-100 lg:block"
        aria-hidden
      />
    </Link>
  );
}

function minutesLabel(minutes: number, t: (key: string, opts?: Record<string, unknown>) => string) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours > 0 && rest > 0) return t('tasks.durationHoursMinutes', { hours, minutes: rest });
  if (hours > 0) return t('tasks.durationHours', { hours });
  return t('tasks.durationMinutes', { minutes });
}


export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const { today, timeZone } = useAccountToday();
  const period = currentPeriodDefaults(today);
  const showTasks = userHasModule(user, 'tasks');
  const showReview = userHasModule(user, 'review');
  const showHabits = userHasModule(user, 'habits');
  const showNutrition = userHasModule(user, 'nutrition');
  const showFinance = userHasModule(user, 'finance');
  const showDiary = userHasModule(user, 'notes');
  const [weekTab, setWeekTab] = useState<WeekTab>(showTasks ? 'tasks' : 'reviews');
  const weekTabId: WeekTab =
    showTasks && (!showReview || weekTab === 'tasks') ? 'tasks' : 'reviews';
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);

  const dashboardQuery = useDashboardStatistics();
  const activityQuery = useActivityStatistics();
  const tasksQuery = useDailyTasksPeriod(
    {
      view: 'month',
      year: period.year,
      month: period.month,
    },
    showTasks,
  );
  const financeQuery = useFinanceSummary(
    {
      view: 'month',
      year: period.year,
      month: period.month,
    },
    showFinance,
  );
  const nutritionQuery = useNutritionPeriod(period.year, period.month, showNutrition);
  const rhythmQuery = useRhythmPeriod(period.year, period.month, showHabits);
  const setWater = useSetWater();
  const updateTask = useUpdateDailyTask();
  const createTask = useCreateDailyTask();
  const [quickTitle, setQuickTitle] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);

  const loading =
    dashboardQuery.isLoading ||
    activityQuery.isLoading ||
    (showTasks && tasksQuery.isLoading) ||
    (showHabits && rhythmQuery.isLoading) ||
    (showFinance && financeQuery.isLoading) ||
    (showNutrition && nutritionQuery.isLoading);

  const weekDays = useMemo(() => lastNKeysFrom(today, 7), [today]);

  if (loading) return <Loader />;

  if (
    dashboardQuery.isError ||
    activityQuery.isError ||
    !dashboardQuery.data ||
    !activityQuery.data
  ) {
    return <ErrorMessage message={t('auth.errors.generic')} />;
  }

  const { stats, recentMaterials } = dashboardQuery.data;
  const todayTasks = sortDailyTasks(
    (tasksQuery.data?.tasks ?? []).filter((task) => task.date === today),
  );
  const todayDone = todayTasks.filter((task) => task.completed).length;
  const todayTotal = todayTasks.length;
  const tasksPercent = todayTotal > 0 ? (todayDone / todayTotal) * 100 : 0;
  const todayMinutes = todayTasks.reduce((sum, task) => sum + task.minutes, 0);
  const todayMinutesLeft = todayTasks
    .filter((task) => !task.completed)
    .reduce((sum, task) => sum + task.minutes, 0);

  const nutrition = nutritionQuery.data;
  const todayMeals = (nutrition?.meals ?? []).filter((meal) => meal.date === today);
  const todayCalories = todayMeals.reduce((sum, meal) => sum + meal.calories, 0);
  const calorieGoal = nutrition?.settings.calorieGoal ?? 2000;
  const waterGoal = nutrition?.settings.waterGoal ?? 8;
  const todayWater = nutrition?.water.find((row) => row.date === today)?.glasses ?? 0;
  const overeating = todayCalories > calorieGoal;

  const reviewsOpen = stats.todayReminders + stats.overdueReminders;
  const reviewsPlanned = stats.completedReviews + reviewsOpen;
  const reviewsPercent = reviewsPlanned > 0 ? (stats.completedReviews / reviewsPlanned) * 100 : 0;

  const currencyBuckets = summarizeByCurrency(financeQuery.data?.operations ?? []);

  const rhythmHabits = rhythmQuery.data?.habits ?? [];
  // Nothing planned yet: the start card is the first thing to see.
  const freshAccount =
    (showTasks || showHabits) &&
    (!showTasks || (tasksQuery.data !== undefined && tasksQuery.data.tasks.length === 0)) &&
    (!showHabits || (rhythmQuery.data !== undefined && rhythmHabits.length === 0));
  // While the account is new, a block joins the dashboard only once it has something to show.
  const isNewAccount = Date.parse(today) - Date.parse(user?.createdAt ?? '') < NEW_ACCOUNT_MS;
  const hasReviewData = !isNewAccount || stats.activeMaterials > 0 || reviewsPlanned > 0;
  const hasHabitData = !isNewAccount || rhythmHabits.length > 0;
  const hasFinanceData = !isNewAccount || (financeQuery.data?.operations ?? []).length > 0;
  const hasNutritionData = !isNewAccount || (nutrition?.meals ?? []).length > 0 || todayWater > 0;
  // Nothing recorded anywhere: only the start card.
  const isStarting =
    freshAccount && !hasReviewData && !hasHabitData && !hasFinanceData && !hasNutritionData;
  const rhythmToday = rhythmQuery.data?.today ?? today;
  const rhythmDone = rhythmHabits.filter((habit) => habit.checks.includes(rhythmToday)).length;
  const rhythmTotal = rhythmHabits.length;

  const weekSeries = weekDays.map((date) => {
    const dayTasks = (tasksQuery.data?.tasks ?? []).filter((task) => task.date === date);
    const tasksDone = dayTasks.filter((task) => task.completed).length;
    const tasksPlanned = dayTasks.length;
    const reviewsDone = activityQuery.data.activity.find((point) => point.date === date)?.count ?? 0;

    return { date, tasksDone, tasksPlanned, reviewsDone };
  });

  const chartMax = Math.max(
    1,
    ...weekSeries.map((day) => {
      if (weekTabId === 'tasks') return Math.max(day.tasksPlanned, day.tasksDone);
      return day.reviewsDone;
    }),
  );
  const weekDone = weekSeries.reduce(
    (sum, day) => sum + (weekTabId === 'tasks' ? day.tasksDone : day.reviewsDone),
    0,
  );
  const weekPlanned = weekSeries.reduce((sum, day) => sum + day.tasksPlanned, 0);
  const weekdayFormat = new Intl.DateTimeFormat(language, { weekday: 'short', timeZone: 'UTC' });

  const onToggleTask = async (task: DailyTask) => {
    setBusyTaskId(task.id);
    try {
      await updateTask.mutateAsync({
        id: task.id,
        payload: { completed: !task.completed },
      });
    } finally {
      setBusyTaskId(null);
    }
  };

  const onQuickAdd = async (event: FormEvent) => {
    event.preventDefault();
    const title = quickTitle.trim();
    if (!title) return;
    setQuickError(null);
    try {
      await createTask.mutateAsync({ title, minutes: 30, date: today });
      setQuickTitle('');
    } catch (error) {
      setQuickError(mutationErrorMessage(error, t));
    }
  };

  const onImportantTask = async (task: DailyTask) => {
    setBusyTaskId(task.id);
    try {
      await updateTask.mutateAsync({
        id: task.id,
        payload: { important: !task.important },
      });
    } finally {
      setBusyTaskId(null);
    }
  };

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      <TimezoneSuggestion />
      <section className="pb-1">
        <p className="inline-flex items-center gap-2 text-xs font-medium text-muted">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden />
          {formatDate(today, language)}
        </p>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1 className="min-w-0 max-w-full truncate text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
                {t('dashboard.welcome', { name: firstName(user?.name) })}
              </h1>
              <PlanChip user={user} />
            </div>
            {showTasks && !freshAccount ? (
              <p className="mt-1 text-sm text-muted">
                {todayTotal === 0
                  ? t('dashboard.dayLineEmpty')
                  : todayDone === todayTotal
                    ? t('dashboard.dayLineDone', { total: todayTotal })
                    : t('dashboard.dayLine', {
                        left: todayTotal - todayDone,
                        time: minutesLabel(todayMinutesLeft, t),
                      })}
              </p>
            ) : null}
          </div>
          {/* Quick shortcuts from tablet width up (they were desktop-only). */}
          <div className={isStarting ? 'hidden' : 'hidden flex-wrap items-center gap-2 sm:flex'}>
            {(
              [
                showTasks ? { to: '/tasks', label: t('dashboard.quick.task'), Icon: CalendarCheck } : null,
                { to: '/notes?compose=thought', label: t('notes.createSnippet'), Icon: Quote },
                { to: '/notes/new', label: t('dashboard.quick.note'), Icon: NotebookPen },
                showNutrition ? { to: '/nutrition', label: t('dashboard.quick.meal'), Icon: Utensils } : null,
                showReview ? { to: '/materials/new', label: t('dashboard.quick.material'), Icon: BookOpen } : null,
                showFinance
                  ? { to: '/finance/transactions', label: t('dashboard.quick.operation'), Icon: Wallet }
                  : null,
              ].filter(Boolean) as { to: string; label: string; Icon: LucideIcon }[]
            ).map(({ to, label, Icon }) => (
              <Link
                key={to}
                to={to}
                className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'gap-1.5' })}
              >
                <Plus className="h-3.5 w-3.5 text-brand-500" aria-hidden />
                <Icon className="h-4 w-4 text-muted" aria-hidden />
                {label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {freshAccount ? <StartCard withSections={isStarting} /> : null}

      {/* Desktop: today's tasks and the week on the left, the rest in a side column.
          Phones: one column in the order below (the column wrappers drop out). */}
      {isStarting ? null : (
      <div className="grid min-w-0 gap-4 sm:gap-5 lg:grid-cols-12 lg:items-start">
        <div className="contents lg:col-span-8 lg:block lg:space-y-5">
          <div className="min-w-0 empty:hidden max-lg:order-3">
        {showTasks ? (
        <article className="min-w-0 overflow-hidden dash-card rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <h2 className="min-w-0 dash-title"><CalendarCheck className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
              {t('dashboard.upcomingTasks')}</h2>
            <div className="flex shrink-0 items-center gap-3">
              {todayTotal > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-ink/[0.05] px-2 py-1 text-xs font-medium text-muted tabular-nums">
                  <Timer className="h-3.5 w-3.5" aria-hidden />
                  {minutesLabel(todayMinutes, t)}
                </span>
              ) : null}
              <Link to="/tasks" className="text-sm font-medium text-brand-500 no-underline">
                {t('dashboard.allTasks')} →
              </Link>
            </div>
          </div>
          {todayTotal > 0 ? (
            <div className="mt-4 flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/[0.07]">
                <div
                  className="h-full rounded-full bg-brand-500 transition-[width] duration-500 ease-out"
                  style={{ width: `${clampPercent(tasksPercent)}%` }}
                />
              </div>
              <span className="shrink-0 text-xs font-semibold text-ink tabular-nums">
                {todayDone} / {todayTotal}
              </span>
            </div>
          ) : null}
          <ul className="mt-3 space-y-1">
            {todayTasks.length === 0 ? (
              <li className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
                {t('dashboard.modules.noTasksToday')}
              </li>
            ) : (
              todayTasks.map((task) => {
                const count = Math.max(1, task.splitCount ?? 1);
                const partsDone = Math.min(count, Math.max(0, task.splitDone ?? 0));
                return (
                <li
                  key={task.id}
                  className={`group/task flex items-center gap-2 rounded-xl py-1 pr-1.5 pl-1 transition hover:bg-brand-500/[0.05] ${
                    busyTaskId === task.id ? 'opacity-60' : ''
                  }`}
                >
                  <button
                    type="button"
                    className="group/check inline-flex h-10 w-10 shrink-0 items-center justify-center"
                    aria-pressed={task.completed}
                    aria-label={task.completed ? t('tasks.markIncomplete') : t('tasks.markComplete')}
                    disabled={busyTaskId === task.id}
                    onClick={() => void onToggleTask(task)}
                  >
                    <span
                      className={`inline-flex h-[1.375rem] w-[1.375rem] items-center justify-center rounded-md border transition ${
                        task.completed
                          ? 'border-brand-500 bg-brand-500 text-on-brand'
                          : 'border-muted/45 text-transparent group-hover/check:border-brand-400'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden />
                    </span>
                  </button>
                  <div className="min-w-0 flex-1 py-1.5">
                    <button
                      type="button"
                      title={t('tasks.inside.open')}
                      className={`block w-full rounded text-left text-sm leading-snug font-medium break-words transition hover:text-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                        task.completed ? 'text-muted line-through decoration-brand-500/60' : 'text-ink'
                      }`}
                      onClick={() => setOpenTaskId(task.id)}
                    >
                      {task.title}
                    </button>
                    <TaskInside task={task} className="mt-1" />
                    {count > 1 ? (
                      <div className="mt-1.5 flex max-w-48 items-center gap-2">
                        <div className="flex flex-1 gap-0.5">
                          {Array.from({ length: count }, (_, index) => (
                            <span
                              key={index}
                              className={`h-1.5 flex-1 rounded-full ${index < partsDone ? 'bg-brand-500' : 'bg-ink/[0.09]'}`}
                            />
                          ))}
                        </div>
                        <span className="text-[0.6875rem] font-semibold text-brand-500 tabular-nums">
                          {t('tasks.splitProgress', { done: partsDone, count })}
                        </span>
                      </div>
                    ) : null}
                  </div>
                  <span className="shrink-0 text-xs font-medium whitespace-nowrap text-muted tabular-nums">
                    {minutesLabel(task.minutes, t)}
                  </span>
                  <FocusButton task={task} compact disabled={busyTaskId === task.id} />
                  <button
                    type="button"
                    aria-pressed={Boolean(task.important)}
                    aria-label={task.important ? t('tasks.unmarkImportant') : t('tasks.markImportant')}
                    title={task.important ? t('tasks.unmarkImportant') : t('tasks.markImportant')}
                    disabled={busyTaskId === task.id}
                    onClick={() => void onImportantTask(task)}
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                      task.important
                        ? 'text-brand-500'
                        : 'text-muted opacity-0 group-hover/task:opacity-100 hover:bg-brand-500/[0.08] hover:text-ink focus-visible:opacity-100 pointer-coarse:opacity-100'
                    }`}
                  >
                    <Flag className={`h-4 w-4 ${task.important ? 'fill-current' : ''}`} aria-hidden />
                  </button>
                </li>
                );
              })
            )}
          </ul>

          <form
            className="mt-3 flex items-center gap-2 rounded-xl px-3 py-1 ring-1 ring-line/70 transition focus-within:ring-brand-500/60"
            onSubmit={(event) => void onQuickAdd(event)}
          >
            <Plus className="h-4 w-4 shrink-0 text-brand-500" aria-hidden />
            <input
              value={quickTitle}
              onChange={(event) => setQuickTitle(event.target.value)}
              placeholder={t('dashboard.quickAddToday')}
              aria-label={t('dashboard.quickAddToday')}
              disabled={createTask.isPending}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink outline-none placeholder:text-muted"
            />
            {quickTitle.trim() ? (
              <button
                type="submit"
                disabled={createTask.isPending}
                className={buttonClasses({ size: 'sm', className: 'shrink-0' })}
              >
                {t('tasks.saveTask')}
              </button>
            ) : null}
          </form>
          <ErrorMessage message={quickError ?? undefined} />

        </article>
        ) : null}
          </div>
          <div className="min-w-0 empty:hidden max-lg:order-4">
        {(showTasks || showReview) && (!isNewAccount || weekPlanned > 0 || hasReviewData) && (
        <article className="min-w-0 overflow-hidden dash-card rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <h2 className="min-w-0 dash-title"><Gauge className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
              {t('dashboard.weekTitle')}</h2>
            {showTasks && showReview ? (
            <div className="flex flex-wrap gap-0.5 rounded-full bg-brand-500/[0.07] p-1 ring-1 ring-line/50">
              {(
                [
                  ['tasks', t('dashboard.weekTabs.tasks')],
                  ['reviews', t('dashboard.weekTabs.reviews')],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    weekTabId === id
                      ? 'bg-brand-500 text-on-brand shadow-sm'
                      : 'text-muted hover:text-ink'
                  }`}
                  onClick={() => setWeekTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-2xl font-semibold tabular-nums text-ink">
              {weekDone}
              {weekTabId === 'tasks' ? (
                <span className="text-base font-medium text-muted"> / {weekPlanned}</span>
              ) : null}
            </span>
            <span className="text-sm text-muted">{t('dashboard.legendDone')}</span>
            {weekTabId === 'tasks' && weekPlanned > 0 ? (
              <span className="rounded-full bg-brand-500/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-brand-500">
                {clampPercent((weekDone / weekPlanned) * 100)}%
              </span>
            ) : null}
          </div>

          {weekTabId === 'tasks' && weekPlanned > 0 ? (
            <div className="relative mt-4 h-3 overflow-hidden rounded-full bg-brand-500/[0.12]" aria-hidden>
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-linear-to-r from-brand-500/55 to-brand-500 transition-[width] duration-700"
                style={{ width: `${clampPercent((weekDone / weekPlanned) * 100)}%` }}
              />
              {[25, 50, 75].map((mark) => (
                <span key={mark} className="absolute inset-y-0 w-0.5 bg-panel/80" style={{ left: `${mark}%` }} />
              ))}
            </div>
          ) : null}

          {/* The week as a scale: one short track per day, filled by what was done. */}
          <ol className="mt-5 grid min-w-0 grid-cols-7 gap-1 sm:gap-2">
            {weekSeries.map((day) => {
              const isTasks = weekTabId === 'tasks';
              const done = isTasks ? day.tasksDone : day.reviewsDone;
              const total = isTasks ? Math.max(day.tasksPlanned, day.tasksDone) : chartMax;
              const share = total > 0 ? Math.min(done / total, 1) : 0;
              const isToday = day.date === today;
              const label = isTasks ? (total > 0 ? `${done}/${total}` : '') : done > 0 ? String(done) : '';
              const complete = isTasks && total > 0 && done >= total;

              return (
                <li
                  key={day.date}
                  title={label ? `${formatDate(day.date, language)}: ${label}` : formatDate(day.date, language)}
                  className={`min-w-0 rounded-2xl px-1 py-2.5 text-center sm:px-2 ${
                    isToday ? 'bg-brand-500/[0.07] ring-1 ring-brand-500/30' : ''
                  }`}
                >
                  <span
                    className={`block truncate text-xs capitalize ${isToday ? 'font-semibold text-brand-500' : 'text-ink/80'}`}
                  >
                    {weekdayFormat.format(new Date(`${day.date}T12:00:00Z`))}
                  </span>
                  <span className="block text-[0.625rem] tabular-nums text-muted">{day.date.slice(8)}</span>
                  <span className="mt-2.5 block h-2 overflow-hidden rounded-full bg-brand-500/[0.12]" aria-hidden>
                    <span
                      className="block h-full rounded-full bg-brand-500 transition-[width] duration-700"
                      style={{ width: `${share * 100}%` }}
                    />
                  </span>
                  <span
                    className={`mt-2 block truncate text-[0.6875rem] font-semibold tabular-nums ${
                      complete ? 'text-brand-500' : label ? 'text-ink' : 'text-muted/60'
                    }`}
                  >
                    {label || '—'}
                  </span>
                </li>
              );
            })}
          </ol>
        </article>
        )}
          </div>
          <div className="min-w-0 empty:hidden max-lg:order-5">
        {showReview && hasReviewData ? (
        <article className="dash-card rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="dash-title"><BookOpen className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
              {t('dashboard.recentTitle')}</h2>
            <Link to="/materials" className="text-sm font-medium text-brand-500 no-underline">
              {t('dashboard.viewAllMaterials')} →
            </Link>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-2">
            {(
              [
                ['activeMaterials', stats.activeMaterials, 'text-ink'],
                ['todayReminders', stats.todayReminders, 'text-brand-500'],
                ['overdueReminders', stats.overdueReminders, stats.overdueReminders > 0 ? 'text-amber-400' : 'text-ink'],
              ] as const
            ).map(([key, value, tone]) => (
              <div key={key} className="rounded-2xl bg-ink/[0.04] px-3 py-2.5">
                <dt className="truncate text-[0.6875rem] text-muted">{t(`dashboard.stats.${key}`)}</dt>
                <dd className={`mt-0.5 text-lg font-semibold tabular-nums ${tone}`}>{value}</dd>
              </div>
            ))}
          </dl>
          {recentMaterials.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title={t('materials.emptyTitle')}
                description={t('materials.emptyDescription')}
              />
            </div>
          ) : (
            <ul className="mt-3 space-y-1">
              {recentMaterials.slice(0, 4).map((material) => {
                return (
                  <li key={material.id}>
                    <Link
                      to={`/materials/${material.id}`}
                      className="flex items-center gap-3 rounded-xl px-2 py-2 no-underline transition hover:bg-brand-500/[0.06]"
                    >
                      <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-muted ring-1 ring-line">
                        <BookOpen className="h-4 w-4" aria-hidden />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-ink">{material.title}</p>
                        <p className="text-xs text-muted">
                          {material.category?.name ?? t('materials.fields.noCategory')} ·{' '}
                          {formatDate(material.learnedAt, language)}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </article>
        ) : null}
          </div>
        </div>
        <div className="contents lg:col-span-4 lg:block lg:space-y-5">
          {showDiary ? (
            <div className="min-w-0 empty:hidden max-lg:order-2">
              <div className="space-y-4">
                <OverloadNotice compact hint />
                <TodayWeatherCard today={today} timeZone={timeZone} />
              </div>
            </div>
          ) : null}
          <div className="min-w-0 empty:hidden max-lg:order-1">
      {(showTasks || (showReview && hasReviewData) || (showHabits && hasHabitData)) && (
      <section
        className={`dash-card rounded-3xl bg-panel px-4 py-4 shadow-sm ring-1 ring-line sm:px-5 ${
          showNutrition ? 'min-[1400px]:col-span-5' : 'min-[1400px]:col-span-12'
        }`}
      >
        <div className="divide-y divide-line/80">
          {showTasks ? (
          <TodayProgressRow
            icon={<CheckCircle2 className="h-5 w-5" aria-hidden />}
            title={t('dashboard.cards.tasksToday')}
            valueText={t('dashboard.cards.of', { done: todayDone, total: todayTotal })}
            percent={tasksPercent}
            to="/tasks"
          />
          ) : null}
          {showReview && hasReviewData ? (
          <TodayProgressRow
            icon={<GraduationCap className="h-5 w-5" aria-hidden />}
            title={t('dashboard.cards.reviews')}
            valueText={t('dashboard.cards.ofPlanned', {
              done: stats.completedReviews,
              total: reviewsPlanned,
            })}
            percent={reviewsPercent}
            to="/review"
          />
          ) : null}
          {showHabits && hasHabitData ? (
          <TodayProgressRow
            icon={<Repeat className="h-5 w-5" aria-hidden />}
            title={t('dashboard.cards.rhythmToday')}
            valueText={
              rhythmTotal === 0
                ? t('dashboard.cards.rhythmEmpty')
                : t('dashboard.cards.of', { done: rhythmDone, total: rhythmTotal })
            }
            percent={rhythmTotal === 0 ? 0 : (rhythmDone / rhythmTotal) * 100}
            to="/habits"
          />
          ) : null}
        </div>
      </section>
      )}
          </div>
          <div className="min-w-0 empty:hidden max-lg:order-2">
      {showNutrition && hasNutritionData ? (
      <section
        className={`dash-card rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5 ${
          showTasks || showReview || showHabits ? 'min-[1400px]:col-span-7' : 'min-[1400px]:col-span-12'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="dash-title"><Utensils className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
              {t('dashboard.fuelTitle')}</h2>
            {overeating ? <Badge tone="danger">{t('calories.overeating')}</Badge> : null}
          </div>
          <Link to="/nutrition" className="text-sm font-medium text-brand-500 no-underline">
            {t('dashboard.allFuel')} →
          </Link>
        </div>
        <div className="mt-3 grid items-center gap-x-6 gap-y-4 sm:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-1">
          <div className="justify-self-center">
            <CalorieGauge
              value={todayCalories}
              goal={calorieGoal}
              unit={t('calories.kcal')}
              over={overeating}
            />
          </div>
          <div className="min-w-0 space-y-3 sm:border-l sm:border-line/50 sm:pl-6 lg:border-l-0 lg:pl-0">
            <p className="flex items-center gap-2 text-sm text-ink">
              <Droplets className="h-4 w-4 shrink-0 text-muted" aria-hidden />
              {todayWater} / {waterGoal} {t('calories.glasses')}
            </p>
            <WaterGlasses
              variant="round"
              glasses={todayWater}
              goal={waterGoal}
              disabled={setWater.isPending}
              onChange={(glasses) => {
                void setWater.mutateAsync({ date: today, glasses });
              }}
            />
            {todayMeals.length === 0 ? (
              <p className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-line/70 px-3 py-2.5 text-sm text-muted">
                <Utensils className="h-4 w-4 shrink-0" aria-hidden />
                {t('dashboard.noMealsToday')}
              </p>
            ) : (
              <ul className="grid gap-2 border-t border-line/50 pt-3 md:grid-cols-2 lg:grid-cols-1">
                {todayMeals.slice(0, 4).map((meal) => {
                  const KindIcon = MEAL_ICONS[meal.kind ?? 'extra'];
                  return (
                    <li
                      key={meal.id}
                      className="flex min-w-0 items-center gap-3 rounded-xl bg-surface/60 px-3 py-2 ring-1 ring-line/60"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-panel text-muted ring-1 ring-line/60">
                        <KindIcon className="h-4 w-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-ink" title={meal.title}>
                          {meal.title}
                        </span>
                        {meal.kind ? (
                          <span className="block text-xs text-muted">{t(`calories.kinds.${meal.kind}`)}</span>
                        ) : null}
                      </span>
                      <span className="shrink-0 text-right tabular-nums">
                        <span className="text-sm font-semibold text-ink">{meal.calories}</span>
                        <span className="ml-1 text-xs text-muted">{t('calories.kcal')}</span>
                      </span>
                    </li>
                  );
                })}
                {todayMeals.length > 4 ? (
                  <li className="md:col-span-2 lg:col-span-1">
                    <Link to="/nutrition" className="text-xs font-medium text-muted no-underline hover:text-ink">
                      +{todayMeals.length - 4} →
                    </Link>
                  </li>
                ) : null}
              </ul>
            )}
          </div>
        </div>
      </section>
      ) : null}
          </div>
          <div className="min-w-0 empty:hidden max-lg:order-6">
        {showFinance && hasFinanceData ? (
        <article className="dash-card rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="dash-title"><Wallet className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
              {t('dashboard.financeTitle')}</h2>
            <Link to="/finance" className="text-sm font-medium text-brand-500 no-underline">
              {t('dashboard.allFinance')} →
            </Link>
          </div>

          {currencyBuckets.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-muted ring-1 ring-line">
                <Wallet className="h-5 w-5" aria-hidden />
              </span>
              <p className="text-sm text-muted">{t('dashboard.modules.noFinance')}</p>
              <Link
                to="/finance/transactions"
                className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'gap-1.5' })}
              >
                <Plus className="h-4 w-4" aria-hidden />
                {t('dashboard.quick.operation')}
              </Link>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {currencyBuckets.map((bucket) => (
                <li
                  key={bucket.currency}
                  className="rounded-2xl bg-brand-50/40 px-3 py-3 ring-1 ring-line/70"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 text-sm font-semibold text-ink">
                      {currencyLabel(bucket.currency, language)}
                    </p>
                    <p className="shrink-0 text-sm font-semibold text-ink">
                      {formatSignedMoney(bucket.balance, language, bucket.currency)}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {t('finance.income')} {formatSignedMoney(bucket.income, language, bucket.currency)}
                    {' · '}
                    {t('finance.expense')} {formatSignedMoney(-bucket.expense, language, bucket.currency)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </article>
        ) : null}
          </div>
        </div>
      </div>
      )}
      <TaskDialog
        task={todayTasks.find((task) => task.id === openTaskId) ?? null}
        onClose={() => setOpenTaskId(null)}
      />
      {/* The side menu (AI setup, the tour) is hidden on narrow screens. */}
      {freshAccount ? null : <AiSetupCard className="min-[1200px]:hidden" />}
    </div>
  );
}
