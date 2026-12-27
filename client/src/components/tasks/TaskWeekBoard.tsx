import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { ChevronLeft, ChevronRight, Flag, Plus, Split, Timer, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FocusButton, TaskTime } from '@/components/focus/FocusTaskParts';
import { begunShare } from '@/features/focus/begunShare';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { sortDailyTasks } from '@/components/tasks/DailyTaskList';
import { TaskInside } from '@/components/tasks/TaskInside';
import { mutationErrorMessage } from '@/features/billing/planLimit';
import {
  useCreateDailyTask,
  useDailyTasksPeriod,
  useUpdateDailyTask,
} from '@/features/tasks/useDailyTasks';
import type { AppLanguage } from '@/i18n';
import type { DailyTask } from '@/types/dailyTask';
import { formatDayMonth, shiftDateKey, weekdayLong, weekdayShort } from '@/utils/date';

const weekdayShortKey = (key: string, language: AppLanguage) =>
  weekdayShort(Number(key.slice(0, 4)), Number(key.slice(5, 7)), Number(key.slice(8, 10)), language);

/** Monday of the week that holds `dateKey`. */
function weekStart(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const weekday = new Date(Date.UTC(year!, month! - 1, day!, 12)).getUTCDay();
  return shiftDateKey(dateKey, -((weekday + 6) % 7));
}

type Patch = { completed?: boolean; splitDone?: number; date?: string };

/** How far (px) the mouse must travel with the button held before a task starts moving. */
const DRAG_START = 5;

/** Part counts offered on the board: a 4×2 grid that fits a narrow day column. */
const SPLIT_CHOICES = [2, 3, 4, 5, 6, 7, 8] as const;

type TaskWeekBoardProps = {
  /** Any day of the week to show. */
  anchorDate: string;
  today: string;
  onAnchorChange: (date: string) => void;
  /** Opens the full day view (edit, delete, import, copy). */
  onOpenDay: (date: string) => void;
  onEdit: (task: DailyTask) => void;
};

const RING = 2 * Math.PI * 15;

function DayRing({ percent }: { percent: number }) {
  return (
    <svg viewBox="0 0 36 36" className="h-9 w-9 -rotate-90 @min-[72rem]:h-11 @min-[72rem]:w-11" aria-hidden>
      <circle cx="18" cy="18" r="15" fill="none" strokeWidth="3.5" className="stroke-brand-500/15" />
      <circle
        cx="18"
        cy="18"
        r="15"
        fill="none"
        strokeWidth="3.5"
        strokeLinecap="round"
        className="stroke-brand-500 transition-[stroke-dashoffset] duration-500 ease-out"
        strokeDasharray={RING}
        strokeDashoffset={RING * (1 - percent / 100)}
      />
    </svg>
  );
}

/**
 * Desktop week board: seven day columns, each with its own tasks and progress. Ticks can
 * be painted: press on a box and drag across others to set them all the same way. Ticks
 * show at once (optimistic) and are saved in the background.
 */
export function TaskWeekBoard({ anchorDate, today, onAnchorChange, onOpenDay, onEdit }: TaskWeekBoardProps) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const monday = weekStart(anchorDate);
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => shiftDateKey(monday, index)), [monday]);
  const sunday = days[6]!;

  // A week can span two months; the API serves whole months.
  const first = useDailyTasksPeriod({ view: 'month', year: Number(monday.slice(0, 4)), month: Number(monday.slice(5, 7)) });
  const crosses = monday.slice(0, 7) !== sunday.slice(0, 7);
  const second = useDailyTasksPeriod(
    { view: 'month', year: Number(sunday.slice(0, 4)), month: Number(sunday.slice(5, 7)) },
    crosses,
  );

  const updateTask = useUpdateDailyTask();
  const createTask = useCreateDailyTask();
  const [patches, setPatches] = useState<Record<string, Patch>>({});
  const [error, setError] = useState<string | null>(null);

  const serverTasks = useMemo(() => {
    const all = [...(first.data?.tasks ?? []), ...(crosses ? (second.data?.tasks ?? []) : [])];
    return all.filter((task) => task.date >= monday && task.date <= sunday);
  }, [crosses, first.data, monday, second.data, sunday]);

  // Server data that already matches a pending tick replaces it (adjusted during render).
  const [seenTasks, setSeenTasks] = useState(serverTasks);
  if (seenTasks !== serverTasks) {
    setSeenTasks(serverTasks);
    const next = { ...patches };
    let changed = false;
    for (const task of serverTasks) {
      const patch = next[task.id];
      if (!patch) continue;
      const matches =
        (patch.completed === undefined || patch.completed === task.completed) &&
        (patch.splitDone === undefined || patch.splitDone === task.splitDone) &&
        (patch.date === undefined || patch.date === task.date);
      if (matches) {
        delete next[task.id];
        changed = true;
      }
    }
    if (changed) setPatches(next);
  }

  const tasks = serverTasks.map((task) => {
    const patch = patches[task.id];
    if (!patch) return task;
    const count = Math.max(1, task.splitCount ?? 1);
    const merged = { ...task, ...patch };
    if (patch.splitDone !== undefined && count > 1) merged.completed = patch.splitDone >= count;
    if (patch.completed !== undefined && count > 1) merged.splitDone = patch.completed ? count : 0;
    return merged;
  });

  const save = (task: DailyTask, patch: Patch) => {
    setPatches((current) => ({ ...current, [task.id]: { ...current[task.id], ...patch } }));
    updateTask.mutateAsync({ id: task.id, payload: patch }).catch((err: unknown) => {
      setPatches((current) => {
        const next = { ...current };
        delete next[task.id];
        return next;
      });
      // A move can hit the free monthly cap of the target month; say so instead of "error".
      setError(patch.date ? mutationErrorMessage(err, t) : t('auth.errors.generic'));
    });
  };

  // Moving a task to another day: press its row with the mouse, move, drop on a day card. Our own
  // pointer handling (not the browser's drag-and-drop) so the site's hand cursor stays on and a
  // small card follows the pointer. Touch keeps the day view for moving.
  const [drag, setDrag] = useState<{ task: DailyTask; x: number; y: number; day: string | null } | null>(null);
  const pending = useRef<{ task: DailyTask; x: number; y: number } | null>(null);
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  const onTaskPointerDown = (event: PointerEvent<HTMLLIElement>, task: DailyTask) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    // Ticks are painted by pressing a box and sweeping; the split controls have their own clicks.
    if ((event.target as HTMLElement).closest('[data-paint-task], [data-no-drag]')) return;
    pending.current = { task, x: event.clientX, y: event.clientY };
  };

  useEffect(() => {
    const root = document.documentElement;
    let active: { task: DailyTask; day: string | null } | null = null;
    const dayAt = (x: number, y: number) =>
      document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-day]')?.dataset.dropDay ?? null;
    const finish = () => {
      active = null;
      pending.current = null;
      root.classList.remove('task-dragging');
      setDrag(null);
    };
    const onMove = (event: globalThis.PointerEvent) => {
      const start = pending.current;
      if (!start) return;
      if (!active) {
        if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < DRAG_START) return;
        active = { task: start.task, day: null };
        root.classList.add('task-dragging');
        window.getSelection()?.removeAllRanges();
      }
      active.day = dayAt(event.clientX, event.clientY);
      setDrag({ task: active.task, x: event.clientX, y: event.clientY, day: active.day });
    };
    const onUp = () => {
      const moved = active;
      finish();
      if (!moved) return;
      // The press ended a move, not a click: keep the title from opening the editor.
      const swallow = (click: MouseEvent) => {
        click.preventDefault();
        click.stopPropagation();
      };
      window.addEventListener('click', swallow, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
      if (moved.day && moved.day !== moved.task.date) {
        setError(null);
        saveRef.current(moved.task, { date: moved.day });
      }
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && active) finish();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', finish);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', finish);
      window.removeEventListener('keydown', onKey);
      root.classList.remove('task-dragging');
    };
  }, []);

  const dragId = drag?.task.id ?? null;
  const dropDay = drag?.day ?? null;

  // Painting: the first box decides tick or untick; boxes the pointer passes over follow.
  // A plain mutable holder (not state): changing it must not re-render.
  const [paint] = useState<{ current: boolean | null }>(() => ({ current: null }));
  useEffect(() => {
    const stop = () => {
      paint.current = null;
    };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, [paint]);

  // Splitting right on the board: a small picker opens under the task.
  const [splitOpen, setSplitOpen] = useState<string | null>(null);
  const [splitBusy, setSplitBusy] = useState<string | null>(null);
  const splitTask = async (task: DailyTask, splitCount: number) => {
    setSplitOpen(null);
    if (splitCount === Math.max(1, task.splitCount ?? 1)) return;
    setError(null);
    setSplitBusy(task.id);
    setPatches((current) => {
      const next = { ...current };
      delete next[task.id];
      return next;
    });
    try {
      await updateTask.mutateAsync({ id: task.id, payload: { splitCount, splitDone: 0 } });
    } catch {
      setError(t('auth.errors.generic'));
    } finally {
      setSplitBusy(null);
    }
  };

  const setTask = (task: DailyTask, completed: boolean) => {
    if (task.completed !== completed) save(task, { completed });
  };
  const setPart = (task: DailyTask, index: number, on: boolean) => {
    const done = Math.max(0, task.splitDone ?? 0);
    const target = on ? Math.max(done, index + 1) : Math.min(done, index);
    if (target !== done) save(task, { splitDone: target });
  };

  // Works for mouse and touch alike: the box under the pointer is looked up by position,
  // because a touch keeps sending its events to the box it started on.
  const onPaintMove = (event: PointerEvent<HTMLDivElement>) => {
    if (paint.current === null) return;
    const target = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-paint-task]');
    const task = target ? tasks.find((item) => item.id === target.dataset.paintTask) : undefined;
    if (!target || !task) return;
    const part = target.dataset.paintPart;
    if (part === undefined) setTask(task, paint.current);
    else setPart(task, Number(part), paint.current);
  };

  const byDay = days.map((date) => {
    const list = sortDailyTasks(tasks.filter((task) => task.date === date));
    const done = list.filter((task) => task.completed).length;
    return { date, list, done, total: list.length, percent: list.length ? Math.round((done / list.length) * 100) : 0 };
  });
  const weekDone = byDay.reduce((sum, day) => sum + day.done, 0);
  const weekTotal = byDay.reduce((sum, day) => sum + day.total, 0);
  const weekPercent = weekTotal ? Math.round((weekDone / weekTotal) * 100) : 0;

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  // Minutes per new task, per day; empty means the default 30.
  const [draftMinutes, setDraftMinutes] = useState<Record<string, string>>({});
  const onAdd = async (event: FormEvent, date: string) => {
    event.preventDefault();
    const title = (drafts[date] ?? '').trim();
    if (!title) return;
    const rawMinutes = (draftMinutes[date] ?? '').trim();
    const minutes = rawMinutes === '' ? 30 : Number(rawMinutes);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 24 * 60) {
      setError(t('tasks.errors.minutes'));
      return;
    }
    setError(null);
    try {
      await createTask.mutateAsync({ title, minutes, date });
      setDrafts((current) => ({ ...current, [date]: '' }));
      setDraftMinutes((current) => ({ ...current, [date]: '' }));
    } catch (err) {
      setError(mutationErrorMessage(err, t));
    }
  };

  const paintProps = (checked: boolean, label: string, onDown: () => void, taskId: string, part?: number) => ({
    type: 'button' as const,
    role: 'checkbox',
    'aria-checked': checked,
    'aria-label': label,
    'data-paint-task': taskId,
    'data-paint-part': part,
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      // Let the pointer keep painting across other boxes.
      event.currentTarget.releasePointerCapture?.(event.pointerId);
      onDown();
    },
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        onDown();
        paint.current = null;
      }
    },
  });

  const box = (checked: boolean, label: string, onDown: () => void, taskId: string) => (
    <button
      {...paintProps(checked, label, onDown, taskId)}
      className={`inline-flex h-5 w-5 shrink-0 touch-none items-center justify-center rounded-md border transition duration-150 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
        checked
          ? 'scale-100 border-brand-500 bg-brand-500 text-on-brand'
          : 'border-muted/45 bg-panel hover:border-brand-400 active:scale-90'
      }`}
    >
      <svg viewBox="0 0 12 12" className={`h-3 w-3 transition ${checked ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`} aria-hidden>
        <path d="M2.5 6.2 5 8.6l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );

  const loading = first.isLoading || (crosses && second.isLoading);

  return (
    <section className="space-y-4">
      <div className="dash-card flex flex-wrap items-center gap-x-6 gap-y-4 rounded-3xl bg-panel p-5 shadow-sm ring-1 ring-line">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted ring-1 ring-line transition hover:text-ink"
            aria-label={t('tasks.board.prevWeek')}
            onClick={() => onAnchorChange(shiftDateKey(monday, -7))}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <p className="min-w-[10.5rem] text-center text-base font-semibold text-ink tabular-nums">
            {formatDayMonth(monday, language)} – {formatDayMonth(sunday, language)}
          </p>
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted ring-1 ring-line transition hover:text-ink"
            aria-label={t('tasks.board.nextWeek')}
            onClick={() => onAnchorChange(shiftDateKey(monday, 7))}
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
          {today < monday || today > sunday ? (
            <button
              type="button"
              className="ml-1 rounded-full px-3 py-2 text-sm font-medium text-brand-500 transition hover:bg-brand-500/10"
              onClick={() => onAnchorChange(today)}
            >
              {t('tasks.board.thisWeek')}
            </button>
          ) : null}
        </div>

        {/* Week overview: the same slim rail for every day, so busy days do not shout. */}
        <div className="grid min-w-[18rem] flex-1 grid-cols-7 gap-2.5" aria-hidden>
          {byDay.map((day) => {
            const isToday = day.date === today;
            const complete = day.total > 0 && day.done === day.total;
            return (
              <div key={day.date} className="min-w-0">
                <div className="flex items-baseline justify-between gap-1 text-[0.6875rem] leading-none">
                  <span className={`truncate capitalize ${isToday ? 'font-semibold text-brand-500' : 'text-muted'}`}>
                    {weekdayShortKey(day.date, language)}
                  </span>
                  <span className={`tabular-nums ${complete ? 'text-brand-500' : 'text-muted'}`}>
                    {day.total ? `${day.done}/${day.total}` : '–'}
                  </span>
                </div>
                <div
                  className={`mt-2 h-1.5 overflow-hidden rounded-full ${
                    isToday ? 'bg-brand-500/20 ring-1 ring-brand-500/30' : 'bg-ink/[0.07]'
                  }`}
                >
                  <div
                    className="h-full rounded-full bg-brand-500 transition-[width] duration-500 ease-out"
                    style={{ width: `${day.percent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <DayRing percent={weekPercent} />
            <span className="absolute inset-0 grid place-items-center text-[0.6875rem] font-semibold text-ink tabular-nums">
              {weekPercent}%
            </span>
          </div>
          <div>
            <p className="text-sm font-semibold text-ink tabular-nums">
              {weekDone} / {weekTotal}
            </p>
            <p className="text-xs text-muted">{t('tasks.board.weekDone')}</p>
          </div>
        </div>
      </div>

      <ErrorMessage message={error ?? undefined} />

      {/* Columns follow the board's own width: two wide columns on a tablet in portrait (the 8th
          cell, the week summary, closes the 4th row), Mon–Thu and Fri–Sun in two rows on laptops,
          all 7 in one row only on very wide screens (2K and up). */}
      <div className="@container" onPointerMove={onPaintMove}>
      <div className={`grid grid-cols-2 gap-3 @min-[60rem]:grid-cols-4 @min-[60rem]:gap-2.5 @min-[72rem]:gap-3 @min-[112rem]:grid-cols-7 ${loading ? 'opacity-60' : ''}`}>
        {byDay.map((day) => {
          const isToday = day.date === today;
          const complete = day.total > 0 && day.done === day.total;
          return (
            <div
              key={day.date}
              data-drop-day={day.date}
              className={`dash-card flex min-w-0 flex-col rounded-2xl bg-panel shadow-sm transition ${
                dropDay === day.date
                  ? 'bg-brand-500/[0.06] ring-2 ring-brand-500'
                  : isToday
                    ? 'ring-1 ring-brand-500/60'
                    : 'ring-1 ring-line'
              }`}
            >
              <button
                type="button"
                className={`flex items-center justify-between gap-1.5 rounded-t-2xl border-b px-2.5 py-2.5 text-left @min-[72rem]:gap-2 @min-[72rem]:px-3 @min-[72rem]:py-3 transition hover:bg-brand-500/[0.05] ${
                  isToday ? 'border-brand-500/30 bg-brand-500/[0.07]' : 'border-line'
                }`}
                title={t('tasks.board.openDay')}
                onClick={() => onOpenDay(day.date)}
              >
                <span className="min-w-0">
                  <span className={`block truncate text-sm font-semibold capitalize ${isToday ? 'text-brand-500' : 'text-ink'}`}>
                    <span className="hidden @min-[72rem]:inline">{weekdayLong(day.date, language)}</span>
                    <span className="@min-[72rem]:hidden">{weekdayShortKey(day.date, language)}</span>
                  </span>
                  <span className="block text-xs text-muted tabular-nums">{formatDayMonth(day.date, language)}</span>
                </span>
                <span className="relative shrink-0">
                  <DayRing percent={day.percent} />
                  <span className="absolute inset-0 grid place-items-center text-[0.5625rem] @min-[72rem]:text-[0.625rem] font-semibold text-ink tabular-nums">
                    {complete ? <Trophy className="h-4 w-4 text-brand-500" aria-hidden /> : `${day.percent}%`}
                  </span>
                </span>
              </button>

              <ul className="flex-1 space-y-0.5 px-2 py-2">
                {day.list.map((task) => {
                  const count = Math.max(1, task.splitCount ?? 1);
                  const partsDone = Math.min(count, Math.max(0, task.splitDone ?? 0));
                  const picking = splitOpen === task.id;
                  return (
                    <li
                      key={task.id}
                      data-task-drag={picking ? undefined : ''}
                      onPointerDown={picking ? undefined : (event) => onTaskPointerDown(event, task)}
                      className={`group/task relative rounded-lg px-1.5 py-1.5 transition hover:bg-brand-500/[0.05] ${
                        splitBusy === task.id || dragId === task.id ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {/* Box and title share one 20px first line, so they sit level. */}
                        <span className="flex h-5 shrink-0 items-center">
                          {box(
                            task.completed,
                            task.title,
                            () => {
                              paint.current = !task.completed;
                              setTask(task, paint.current);
                            },
                            task.id,
                          )}
                        </span>
                        <button
                          type="button"
                          data-drag-handle=""
                          className={`min-w-0 flex-1 text-left text-[0.8125rem] leading-5 break-words transition [overflow-wrap:anywhere] ${
                            task.completed ? 'text-muted line-through decoration-brand-500/60' : 'text-ink'
                          }`}
                          title={t('tasks.inside.open')}
                          onClick={() => onEdit(task)}
                        >
                          {task.title}
                        </button>
                        {/* Flag and split button each have their own slot at the row's end, side by
                            side, so neither ever covers the other or the title. The button shows on
                            hover, always on touch screens, and while its picker is open. */}
                        <span data-no-drag="" className="-my-0.5 flex shrink-0 items-center gap-1">
                          {task.important ? (
                            <Flag className="h-3 w-3 fill-current text-brand-500" aria-hidden />
                          ) : null}
                        <button
                          type="button"
                          aria-expanded={picking}
                          aria-label={`${t('tasks.split')} · ${task.title}`}
                          title={t('tasks.split')}
                          disabled={splitBusy === task.id}
                          onClick={() => setSplitOpen(picking ? null : task.id)}
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-md ring-1 transition focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 pointer-coarse:opacity-100 ${
                            picking
                              ? 'bg-brand-500/15 text-brand-500 opacity-100 ring-brand-500/40'
                              : 'text-muted opacity-0 ring-line group-hover/task:opacity-100 hover:text-brand-500 hover:ring-brand-500/50'
                          }`}
                        >
                          <Split className="h-3 w-3" aria-hidden />
                        </button>
                          <FocusButton task={task} compact="small" quiet={!isToday} disabled={splitBusy === task.id} />
                        </span>
                      </div>
                      <TaskInside task={task} className="ml-7 text-[0.6875rem] leading-4" />
                      {count === 1 && (task.spentSeconds ?? 0) >= 60 ? (
                        <p className="ml-7 text-[0.6875rem] leading-4 text-muted tabular-nums">
                          <TaskTime task={task} />
                        </p>
                      ) : null}
                      {picking ? (
                        <div
                          className="mt-2 ml-7 rounded-lg bg-brand-500/[0.06] p-1.5 ring-1 ring-line"
                          onKeyDown={(event) => {
                            if (event.key === 'Escape') setSplitOpen(null);
                          }}
                        >
                          <p className="mb-1.5 px-0.5 text-[0.6875rem] font-medium text-muted">{t('tasks.splitHint')}</p>
                          <div className="grid grid-cols-4 gap-1">
                            {SPLIT_CHOICES.map((choice) => (
                              <button
                                key={choice}
                                type="button"
                                aria-pressed={choice === count}
                                onClick={() => void splitTask(task, choice)}
                                className={`h-6 rounded-md text-[0.6875rem] font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                                  choice === count
                                    ? 'bg-brand-500 text-on-brand'
                                    : 'bg-panel text-ink ring-1 ring-line hover:bg-brand-500 hover:text-on-brand hover:ring-brand-500'
                                }`}
                              >
                                {choice}
                              </button>
                            ))}
                          </div>
                          {count > 1 ? (
                            <button
                              type="button"
                              onClick={() => void splitTask(task, 1)}
                              className="mt-1.5 px-0.5 text-[0.6875rem] font-medium text-muted transition hover:text-ink"
                            >
                              {t('tasks.unsplit')}
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                      {count > 1 ? (
                        <div className="mt-2 ml-7">
                          {/* One joined bar: done parts filled, the next one outlined. */}
                          <div className="flex h-3.5 gap-[3px]">
                            {Array.from({ length: count }, (_, index) => {
                              const done = index < partsDone;
                              const next = index === partsDone;
                              const begun = begunShare(task, index);
                              return (
                                <button
                                  key={index}
                                  {...paintProps(
                                    done,
                                    `${task.title} ${index + 1}/${count}`,
                                    () => {
                                      paint.current = !done;
                                      setPart(task, index, paint.current);
                                    },
                                    task.id,
                                    index,
                                  )}
                                  className={`relative min-w-0 flex-1 touch-none transition-colors duration-200 select-none first:rounded-l-full last:rounded-r-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                                    done
                                      ? 'bg-brand-500'
                                      : next && !task.completed
                                        ? 'bg-brand-500/20 ring-1 ring-brand-500/60 ring-inset hover:bg-brand-500/35'
                                        : 'bg-brand-500/[0.12] hover:bg-brand-500/25'
                                  }`}
                                >
                                  {next && begun ? (
                                    <span
                                      className="pointer-events-none absolute inset-y-0 left-0 bg-brand-500/45"
                                      style={{ width: `${begun * 100}%` }}
                                      aria-hidden
                                    />
                                  ) : null}
                                </button>
                              );
                            })}
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2 text-[0.6875rem] text-muted tabular-nums">
                            <span className={partsDone === count ? 'font-semibold text-brand-500' : 'font-semibold text-ink'}>
                              {partsDone}/{count}
                            </span>
                            {/* Time done of the task's total, as on the day page; worked time once the timer ran. */}
                            <span className="inline-flex items-center gap-1 whitespace-nowrap">
                              <Timer className="hidden h-3 w-3 @min-[72rem]:block" aria-hidden />
                              {(task.spentSeconds ?? 0) >= 60 ? (
                                <TaskTime task={task} />
                              ) : (
                                <>
                                  {Math.round((task.minutes * partsDone) / count)}/{task.minutes} {t('tasks.minShort')}
                                </>
                              )}
                            </span>
                          </div>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>

              <form className="px-2 pb-2" onSubmit={(event) => void onAdd(event, day.date)}>
                <div className="flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-muted ring-line transition focus-within:ring-1 hover:bg-brand-500/[0.05]">
                  <Plus className="h-4 w-4 shrink-0" aria-hidden />
                  <input
                    value={drafts[day.date] ?? ''}
                    onChange={(event) => setDrafts((current) => ({ ...current, [day.date]: event.target.value }))}
                    placeholder={t('tasks.board.add')}
                    aria-label={`${t('tasks.board.add')} · ${formatDayMonth(day.date, language)}`}
                    className="min-w-0 flex-1 bg-transparent text-[0.8125rem] text-ink outline-none placeholder:text-muted"
                  />
                  {/* Time for the new task, right in the row (30 min when left empty). */}
                  <label className="flex shrink-0 items-center gap-1 rounded-md bg-ink/[0.05] px-1.5 py-0.5 ring-1 ring-line transition focus-within:ring-brand-500/60">
                    <Timer className="h-3 w-3" aria-hidden />
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={24 * 60}
                      value={draftMinutes[day.date] ?? ''}
                      onChange={(event) =>
                        setDraftMinutes((current) => ({ ...current, [day.date]: event.target.value }))
                      }
                      placeholder="30"
                      aria-label={`${t('tasks.minutes')} · ${formatDayMonth(day.date, language)}`}
                      className="w-8 [appearance:textfield] bg-transparent text-right text-[0.75rem] text-ink tabular-nums outline-none placeholder:text-muted [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <span className="text-[0.6875rem]">{t('tasks.minShort')}</span>
                  </label>
                  {/* With two fields, Enter submits only when the form has a submit button. */}
                  <button type="submit" tabIndex={-1} className="sr-only">
                    {t('tasks.saveTask')}
                  </button>
                </div>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-x-2 border-t border-line px-3 py-2 text-xs text-muted tabular-nums">
                <span>
                  {t('tasks.board.done')} <span className="font-semibold text-ink">{day.done}</span>
                </span>
                <span>
                  {t('tasks.board.left')} <span className="font-semibold text-ink">{day.total - day.done}</span>
                </span>
              </div>
            </div>
          );
        })}
        {/* In the two-row layout the 8th cell rounds the week off instead of staying empty. */}
        <div className="flex min-w-0 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-line px-3 py-6 text-center @min-[112rem]:hidden">
          <div className="relative">
            <DayRing percent={weekPercent} />
            <span className="absolute inset-0 grid place-items-center text-[0.625rem] font-semibold text-ink tabular-nums">
              {weekPercent}%
            </span>
          </div>
          <div>
            <p className="text-lg font-semibold text-ink tabular-nums">
              {weekDone} / {weekTotal}
            </p>
            <p className="text-xs text-muted">{t('tasks.board.weekDone')}</p>
          </div>
          <button
            type="button"
            onClick={() => onAnchorChange(shiftDateKey(monday, 7))}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-brand-500 ring-1 ring-line transition hover:bg-brand-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            {t('tasks.board.nextWeek')}
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      </div>
      </div>
      <p className="text-xs text-muted">{t('tasks.board.hint')}</p>

      {/* The task being moved follows the pointer as a small card. */}
      {drag ? (
        <div
          aria-hidden
          className="pointer-events-none fixed top-0 left-0 z-[100] max-w-[16rem] rounded-xl bg-panel px-3 py-2 text-[0.8125rem] leading-5 text-ink shadow-[0_18px_40px_-16px_rgba(0,0,0,0.6)] ring-1 ring-brand-500/70"
          style={{ transform: `translate3d(${drag.x + 14}px, ${drag.y + 10}px, 0) rotate(-2deg)` }}
        >
          <span className="line-clamp-2 break-words">{drag.task.title}</span>
        </div>
      ) : null}
    </section>
  );
}
