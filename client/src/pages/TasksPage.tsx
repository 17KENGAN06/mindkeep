import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import { ApiError } from '@/api/client';
import { Calendar } from '@/components/Calendar';
import { FocusCard } from '@/components/focus/FocusCard';
import { DailyTaskList } from '@/components/tasks/DailyTaskList';
import { TaskPeriodControls } from '@/components/tasks/TaskPeriodControls';
import { TaskDayBoard } from '@/components/tasks/TaskDayBoard';
import { TaskMonthBoard } from '@/components/tasks/TaskMonthBoard';
import { TaskWeekBoard } from '@/components/tasks/TaskWeekBoard';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Input } from '@/components/ui/Input';
import { Loader } from '@/components/ui/Loader';
import { mutationErrorMessage } from '@/features/billing/planLimit';
import { PlanRemain } from '@/components/billing/PlanRemain';
import { TaskCopyDialog } from '@/features/tasks/TaskCopyDialog';
import { TaskEditDialog } from '@/features/tasks/TaskEditDialog';
import { TaskImportDialog } from '@/features/tasks/TaskImportDialog';
import { useAiSetup } from '@/features/aiSetup/aiSetupContext';
import { TaskDemoPlayer } from '@/features/tasks/TaskDemoPlayer';
import { useAuth } from '@/features/auth/useAuth';
import {
  useBulkCreateDailyTasks,
  useCopyDailyTasks,
  useCreateDailyTask,
  useDailyTasksPeriod,
  useDeleteDailyTask,
  useUpdateDailyTask,
} from '@/features/tasks/useDailyTasks';
import type { DailyTask, DailyTaskView } from '@/types/dailyTask';
import { useAccountToday, useTodayRollover } from '@/features/time/useAccountToday';
import { useMediaQuery } from '@/hooks/useMediaQuery';

// date + taskId: opened from the bell / notifications — show that day and the task on it.
type LocationState = { year?: number; month?: number; date?: string; taskId?: string } | null;

type Layout = 'day' | 'week' | 'month';
const LAYOUT_KEY = 'lr_tasks_layout';

function savedLayout(): Layout {
  try {
    const saved = localStorage.getItem(LAYOUT_KEY);
    return saved === 'day' || saved === 'month' ? saved : 'week';
  } catch {
    return 'week';
  }
}

function isDay(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function TasksPage() {
  const { t } = useTranslation();
  const { openAiSetup } = useAiSetup();
  const location = useLocation();
  const navState = location.state as LocationState;
  const { today, year: todayYear, month: todayMonth } = useAccountToday();
  const { user } = useAuth();

  const [view, setView] = useState<DailyTaskView>('month');
  const [year, setYear] = useState(
    isDay(navState?.date) ? Number(navState.date.slice(0, 4)) : (navState?.year ?? todayYear),
  );
  const [month, setMonth] = useState(
    isDay(navState?.date) ? Number(navState.date.slice(5, 7)) : (navState?.month ?? todayMonth),
  );
  const [selectedDate, setSelectedDate] = useState<string | null>(() => {
    if (isDay(navState?.date)) return navState.date;
    if (navState?.year && navState?.month) {
      return `${navState.year}-${String(navState.month).padStart(2, '0')}-01`;
    }
    return today;
  });
  // At midnight, move along only if the user was still looking at the old "today".
  useTodayRollover(today, (previous, next) => {
    if (selectedDate !== previous) return;
    setSelectedDate(next);
    setYear(Number(next.slice(0, 4)));
    setMonth(Number(next.slice(5, 7)));
  });
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState('30');
  const [formError, setFormError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [boardEditing, setBoardEditing] = useState<DailyTask | null>(null);
  // Week board: tablets and desktops; phones keep the day view.
  const isDesktop = useMediaQuery('(min-width: 768px)');
  // Month board: desktop widths only; tablets keep Week / Day.
  const isWide = useMediaQuery('(min-width: 1024px)');
  const [layout, setLayoutState] = useState<Layout>(savedLayout);
  const setLayout = (next: Layout) => {
    setLayoutState(next);
    try {
      localStorage.setItem(LAYOUT_KEY, next);
    } catch {
      // Private mode: the choice lasts for this visit only.
    }
  };

  const periodQuery = useDailyTasksPeriod({
    view,
    year,
    ...(view === 'month' ? { month } : {}),
  });
  const createTask = useCreateDailyTask();
  const bulkCreate = useBulkCreateDailyTasks();
  const copyTasks = useCopyDailyTasks();
  const updateTask = useUpdateDailyTask();
  const deleteTask = useDeleteDailyTask();

  // Opened from the bell / notifications (also while already on this page): show the task's day,
  // then scroll to the task once the month is loaded and outline it for a few seconds.
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  if (isDay(navState?.date) && focusedKey !== location.key) {
    setFocusedKey(location.key);
    setView('month');
    // A task opened from a notification is shown in its day.
    setLayoutState('day');
    setYear(Number(navState.date.slice(0, 4)));
    setMonth(Number(navState.date.slice(5, 7)));
    setSelectedDate(navState.date);
    setHighlightId(navState.taskId ?? null);
  }

  const focusReady = Boolean(
    highlightId &&
      periodQuery.data?.tasks.some((task) => task.id === highlightId && task.date === selectedDate),
  );
  useEffect(() => {
    if (!focusReady || !highlightId) return;
    const scroll = window.setTimeout(() => {
      document
        .getElementById(`task-${highlightId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    const fade = window.setTimeout(() => setHighlightId(null), 4500);
    return () => {
      window.clearTimeout(scroll);
      window.clearTimeout(fade);
    };
  }, [focusReady, highlightId, focusedKey]);

  // Keep the selected day inside the shown month (adjusted during render, before paint).
  if (view === 'month' && selectedDate) {
    const [y, m] = selectedDate.split('-').map(Number);
    if (y !== year || m !== month) {
      setSelectedDate(`${year}-${String(month).padStart(2, '0')}-01`);
    }
  }

  if (periodQuery.isLoading) return <Loader />;
  if (periodQuery.isError || !periodQuery.data) {
    return <ErrorMessage message={t('auth.errors.generic')} />;
  }

  const data = periodQuery.data;
  // A saved "month" on a narrower screen falls back to the week board.
  const shownLayout: Layout = layout === 'month' && !isWide ? 'week' : layout;
  const showWeek = isDesktop && shownLayout === 'week' && view === 'month';
  const showMonth = isWide && shownLayout === 'month' && view === 'month';
  const showBoard = showWeek || showMonth;
  // Desktop day view: its own layout; phones keep the list below.
  const showDayBoard = isDesktop && shownLayout === 'day' && view === 'month';
  const dayTasks =
    view === 'month' && selectedDate
      ? data.tasks.filter((task) => task.date === selectedDate)
      : [];

  const dayTotals = dayTasks.reduce(
    (acc, task) => {
      acc.total += 1;
      acc.minutes += task.minutes;
      if (task.completed) {
        acc.completed += 1;
        acc.minutesDone += task.minutes;
      }
      return acc;
    },
    { total: 0, completed: 0, minutes: 0, minutesDone: 0 },
  );

  const createFor = async (rawTitle: string, rawMinutes: number): Promise<boolean> => {
    setFormError(null);
    if (!selectedDate) {
      setFormError(t('tasks.pickDayFirst'));
      return false;
    }
    if (!rawTitle.trim()) {
      setFormError(t('tasks.errors.title'));
      return false;
    }
    if (!Number.isFinite(rawMinutes) || rawMinutes < 1) {
      setFormError(t('tasks.errors.minutes'));
      return false;
    }
    try {
      await createTask.mutateAsync({ title: rawTitle.trim(), minutes: rawMinutes, date: selectedDate });
      return true;
    } catch (error) {
      setFormError(mutationErrorMessage(error, t));
      return false;
    }
  };

  const onCreate = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (!selectedDate) {
      setFormError(t('tasks.pickDayFirst'));
      return;
    }
    const parsedMinutes = Number(minutes);
    if (!title.trim()) {
      setFormError(t('tasks.errors.title'));
      return;
    }
    if (!Number.isFinite(parsedMinutes) || parsedMinutes < 1) {
      setFormError(t('tasks.errors.minutes'));
      return;
    }

    try {
      await createTask.mutateAsync({
        title: title.trim(),
        minutes: parsedMinutes,
        date: selectedDate,
      });
      setTitle('');
      setMinutes('30');
    } catch (error) {
      setFormError(mutationErrorMessage(error, t));
    }
  };

  const onImport = async (tasks: { title: string; minutes: number }[]) => {
    if (!selectedDate) return;
    setImportError(null);
    try {
      await bulkCreate.mutateAsync({ date: selectedDate, tasks });
      setImportOpen(false);
    } catch (error) {
      setImportError(mutationErrorMessage(error, t, 'tasks.errors.importEmpty'));
    }
  };

  const onCopy = async (dates: string[]) => {
    if (!selectedDate) return;
    setCopyError(null);
    try {
      await copyTasks.mutateAsync({ from: selectedDate, to: dates });
      setCopyOpen(false);
    } catch (error) {
      const code = error instanceof ApiError ? error.code : null;
      if (code === 'COPY_EMPTY') {
        setCopyError(t('tasks.errors.copyEmpty'));
        return;
      }
      if (code === 'COPY_NO_DAYS') {
        setCopyError(t('tasks.errors.copyNoDays'));
        return;
      }
      setCopyError(mutationErrorMessage(error, t));
    }
  };

  // Ticks show at once (see useUpdateDailyTask), so the row is not locked while it saves.
  const onToggle = async (task: DailyTask) => {
    setFormError(null);
    try {
      await updateTask.mutateAsync({
        id: task.id,
        payload: { completed: !task.completed },
      });
    } catch {
      setFormError(t('auth.errors.generic'));
    }
  };

  const onImportant = async (task: DailyTask) => {
    setBusyId(task.id);
    setFormError(null);
    try {
      await updateTask.mutateAsync({
        id: task.id,
        payload: { important: !task.important },
      });
    } catch {
      setFormError(t('auth.errors.generic'));
    } finally {
      setBusyId(null);
    }
  };

  const onSplit = async (task: DailyTask, splitCount: number) => {
    setBusyId(task.id);
    setFormError(null);
    try {
      await updateTask.mutateAsync({
        id: task.id,
        payload: { splitCount, splitDone: splitCount === 1 ? 0 : 0 },
      });
    } catch {
      setFormError(t('auth.errors.generic'));
    } finally {
      setBusyId(null);
    }
  };

  const onSetPart = async (task: DailyTask, splitDone: number) => {
    setFormError(null);
    try {
      await updateTask.mutateAsync({
        id: task.id,
        payload: { splitDone },
      });
    } catch {
      setFormError(t('auth.errors.generic'));
    }
  };

  const onDelete = async (id: string) => {
    setBusyId(id);
    setFormError(null);
    try {
      await deleteTask.mutateAsync(id);
    } catch {
      setFormError(t('auth.errors.generic'));
    } finally {
      setBusyId(null);
    }
  };

  const statsBlock = (
      <section data-tour-id="tasks-stats" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: t('tasks.statTotal'), value: data.totals.total },
          { label: t('tasks.statCompleted'), value: data.totals.completed },
          { label: t('tasks.statPending'), value: data.totals.pending + data.totals.overdue },
          {
            label: t('tasks.statMinutes'),
            value: `${data.totals.minutesDone}/${data.totals.minutes}`,
          },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl bg-panel p-4 shadow-sm ring-1 ring-line">
            <p className="text-xs font-medium tracking-wide text-muted uppercase">{card.label}</p>
            <p className="mt-2 text-2xl font-semibold text-ink">{card.value}</p>
          </div>
        ))}
      </section>
  );

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">{t('tasks.title')}</h1>
          <PlanRemain feature="tasks" />
        </div>
        <div className="flex flex-wrap items-center gap-3">
        {view === 'month' ? (
          <Button
            type="button"
            variant="secondary"
            className="!w-auto px-4 py-2 text-sm"
            data-tour-id="tasks-ai"
            onClick={() => openAiSetup({ period: showMonth ? 'month' : 'week' })}
          >
            <Sparkles className="h-4 w-4 text-brand-500" aria-hidden />
            {t('aiSetup.open')}
          </Button>
        ) : null}
        {isDesktop && user?.role === 'ADMIN' ? (
          <TaskDemoPlayer
            today={today}
            onFocusDay={(date) => {
              setView('month');
              setSelectedDate(date);
              setYear(Number(date.slice(0, 4)));
              setMonth(Number(date.slice(5, 7)));
            }}
          />
        ) : null}
        {isDesktop && view === 'month' ? (
          <div data-tour-id="tasks-layout" className="inline-flex rounded-full bg-brand-500/[0.07] p-1 ring-1 ring-line/50" role="group">
            {(isWide ? (['month', 'week', 'day'] as const) : (['week', 'day'] as const)).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={shownLayout === option}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  shownLayout === option ? 'bg-brand-500 text-on-brand shadow-sm' : 'text-muted hover:text-ink'
                }`}
                onClick={() => setLayout(option)}
              >
                {t(
                  option === 'month'
                    ? 'tasks.layoutMonth'
                    : option === 'week'
                      ? 'tasks.layoutWeek'
                      : 'tasks.layoutDay',
                )}
              </button>
            ))}
          </div>
        ) : null}
        </div>
      </section>

      {showMonth ? (
        <div data-tour-id="tasks-board" className="min-w-0">
        <TaskMonthBoard
          year={year}
          month={month}
          today={today}
          onMonthChange={(nextYear, nextMonth) => {
            setYear(nextYear);
            setMonth(nextMonth);
          }}
          onOpenDay={(date) => {
            setSelectedDate(date);
            setYear(Number(date.slice(0, 4)));
            setMonth(Number(date.slice(5, 7)));
            setLayout('day');
          }}
        />
        </div>
      ) : null}

      {showWeek ? (
        <>
          <div data-tour-id="tasks-board" className="min-w-0">
          <TaskWeekBoard
            anchorDate={selectedDate ?? today}
            today={today}
            onAnchorChange={(date) => {
              setSelectedDate(date);
              setYear(Number(date.slice(0, 4)));
              setMonth(Number(date.slice(5, 7)));
            }}
            onOpenDay={(date) => {
              setSelectedDate(date);
              setYear(Number(date.slice(0, 4)));
              setMonth(Number(date.slice(5, 7)));
              setLayout('day');
            }}
            onEdit={(task) => {
              setEditError(null);
              setBoardEditing(task);
            }}
          />
          </div>
          <TaskEditDialog
            task={boardEditing}
            isLoading={updateTask.isPending}
            error={editError}
            onClose={() => setBoardEditing(null)}
            onSave={(values) => {
              if (!boardEditing) return;
              setEditError(null);
              updateTask
                .mutateAsync({ id: boardEditing.id, payload: values })
                .then(() => setBoardEditing(null))
                .catch((error: unknown) => setEditError(mutationErrorMessage(error, t)));
            }}
          />
        </>
      ) : null}

      {showBoard || showDayBoard ? null : (
      <TaskPeriodControls
        view={view}
        year={year}
        month={month}
        onViewChange={setView}
        onYearChange={setYear}
        onMonthChange={setMonth}
      />
      )}

      {view === 'year' ? statsBlock : null}

      {showBoard ? null : view === 'year' ? (
        <section className="rounded-3xl bg-panel p-5 shadow-sm ring-1 ring-line">
          <h2 className="text-base font-semibold text-ink">{t('tasks.yearBreakdown')}</h2>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.byMonth.map((item) => (
              <button
                key={item.month}
                type="button"
                className="rounded-2xl bg-brand-50/40 px-3 py-3 text-left ring-1 ring-line/70 transition hover:ring-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                onClick={() => {
                  setMonth(item.month);
                  setView('month');
                  setSelectedDate(
                    `${year}-${String(item.month).padStart(2, '0')}-01`,
                  );
                }}
              >
                <p className="text-sm font-medium text-ink">
                  {t(`finance.months.${item.month}`)}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {t('tasks.monthStats', {
                    total: item.total,
                    completed: item.completed,
                  })}
                </p>
                <p className="mt-1 text-sm font-semibold text-brand-500">
                  {item.minutesDone}/{item.minutes} {t('tasks.minShort')}
                </p>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <>
          {showDayBoard && selectedDate ? (
            <div data-tour-id="tasks-board" className="min-w-0">
            <TaskDayBoard
              date={selectedDate}
              today={today}
              monthTasks={data.tasks}
              busyId={busyId}
              highlightId={highlightId}
              formError={formError}
              isCreating={createTask.isPending}
              onDateChange={(date) => {
                setSelectedDate(date);
                setYear(Number(date.slice(0, 4)));
                setMonth(Number(date.slice(5, 7)));
              }}
              onCreate={createFor}
              onToggle={(task) => void onToggle(task)}
              onImportant={(task) => void onImportant(task)}
              onDelete={(id) => void onDelete(id)}
              onEdit={(task) => {
                setEditError(null);
                setEditingId(task.id);
              }}
              onSplit={(task, count) => void onSplit(task, count)}
              onSetPart={(task, done) => void onSetPart(task, done)}
              onImport={() => {
                setImportError(null);
                setImportOpen(true);
              }}
              onCopy={() => {
                setCopyError(null);
                setCopyOpen(true);
              }}
              onYearView={() => setView('year')}
            />
            </div>
          ) : (
          <>
          <div id="tasks-phone-calendar" className="min-w-0">
          <Calendar
            compact
            year={year}
            month={month}
            selectedDate={selectedDate}
            days={data.days.map((day) => ({ ...day, skipped: 0, important: day.important ?? 0 }))}
            onMonthChange={(nextYear, nextMonth) => {
              setYear(nextYear);
              setMonth(nextMonth);
            }}
            onSelectDate={setSelectedDate}
          />
          </div>

          <section data-tour-id="tasks-day" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-ink">
                {selectedDate
                  ? t('tasks.dayTitle', { date: selectedDate })
                  : t('tasks.pickDay')}
              </h2>
              {selectedDate ? (
                <p className="text-sm text-muted">
                  {t('tasks.dayStats', {
                    completed: dayTotals.completed,
                    total: dayTotals.total,
                    minutes: dayTotals.minutes,
                  })}
                </p>
              ) : null}
            </div>

            <div data-tour-id="tasks-list" className="min-w-0">
            <DailyTaskList
              tasks={dayTasks}
              onToggle={(task) => void onToggle(task)}
              onImportant={(task) => void onImportant(task)}
              onDelete={(id) => void onDelete(id)}
              onEdit={(task) => {
                setEditError(null);
                setEditingId(task.id);
              }}
              onSplit={(task, count) => void onSplit(task, count)}
              onSetPart={(task, done) => void onSetPart(task, done)}
              busyId={busyId}
              highlightId={highlightId}
            />
            </div>

            <FocusCard />

            <section className="rounded-3xl bg-panel p-5 shadow-sm ring-1 ring-line">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">{t('tasks.addTask')}</h3>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    className="!w-auto px-3 py-2 text-sm"
                    disabled={!selectedDate}
                    onClick={() => {
                      setImportError(null);
                      setImportOpen(true);
                    }}
                  >
                    {t('tasks.import')}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    className="!w-auto px-3 py-2 text-sm"
                    disabled={!selectedDate || dayTasks.length === 0}
                    title={!dayTasks.length ? t('tasks.copyNone') : undefined}
                    onClick={() => {
                      setCopyError(null);
                      setCopyOpen(true);
                    }}
                  >
                    {t('tasks.copy')}
                  </Button>
                </div>
              </div>
              <form
                className="mt-3 grid gap-3 sm:grid-cols-[1fr_8.75rem_auto]"
                onSubmit={(event) => void onCreate(event)}
              >
                <Input
                  label={t('tasks.taskTitle')}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={t('tasks.taskTitlePlaceholder')}
                />
                <Input
                  label={t('tasks.minutes')}
                  type="number"
                  min="1"
                  max="1440"
                  value={minutes}
                  onChange={(event) => setMinutes(event.target.value)}
                />
                <div className="flex items-end">
                  <Button type="submit" isLoading={createTask.isPending} className="w-full sm:w-auto">
                    {t('tasks.saveTask')}
                  </Button>
                </div>
              </form>
              <ErrorMessage message={formError ?? undefined} />
            </section>
          </section>

          {statsBlock}
          </>
          )}

          <TaskEditDialog
            task={dayTasks.find((task) => task.id === editingId) ?? null}
            isLoading={updateTask.isPending}
            error={editError}
            onClose={() => setEditingId(null)}
            onSave={(values) => {
              if (!editingId) return;
              setEditError(null);
              updateTask
                .mutateAsync({ id: editingId, payload: values })
                .then(() => setEditingId(null))
                .catch((error: unknown) => setEditError(mutationErrorMessage(error, t)));
            }}
          />
          <TaskImportDialog
            open={importOpen}
            date={selectedDate ?? ''}
            isLoading={bulkCreate.isPending}
            error={importError}
            onClose={() => setImportOpen(false)}
            onImport={(tasks) => void onImport(tasks)}
          />
          {selectedDate ? (
            <TaskCopyDialog
              open={copyOpen}
              from={selectedDate}
              taskCount={dayTasks.length}
              year={year}
              month={month}
              isLoading={copyTasks.isPending}
              error={copyError}
              onClose={() => setCopyOpen(false)}
              onCopy={(dates) => void onCopy(dates)}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
