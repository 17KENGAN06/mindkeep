import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Flag, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { sortDailyTasks } from '@/components/tasks/DailyTaskList';
import { TaskMonthStats } from '@/components/tasks/TaskMonthStats';
import { mutationErrorMessage } from '@/features/billing/planLimit';
import { useDailyTasksPeriod, useUpdateDailyTask } from '@/features/tasks/useDailyTasks';
import type { AppLanguage } from '@/i18n';
import type { DailyTask } from '@/types/dailyTask';
import { formatMonthTitle, weekdayShort } from '@/utils/date';

const RING = 2 * Math.PI * 15;
/** Tasks listed on a day card; the rest show as "+N" (the card opens the full day). */
const MAX_SHOWN = 5;

type TaskMonthBoardProps = {
  year: number;
  month: number;
  today: string;
  onMonthChange: (year: number, month: number) => void;
  /** Opens the full day view (edit, delete, import, copy). */
  onOpenDay: (date: string) => void;
};

function shiftMonth(year: number, month: number, delta: number) {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

function Ring({ percent, className }: { percent: number; className: string }) {
  return (
    <svg viewBox="0 0 36 36" className={`-rotate-90 ${className}`} aria-hidden>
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
 * Desktop month board: a Monday-first calendar of the month under a weekday header. Each day is
 * a card with its tasks (tick boxes, up to MAX_SHOWN, then "+N") and done / total with a progress
 * ring. The board widens the dashboard column (`.dash-wide`) so cards stay roomy. Ticks show at once
 * and are saved in the background; a click elsewhere on a day opens it in the Day view.
 */
export function TaskMonthBoard({ year, month, today, onMonthChange, onOpenDay }: TaskMonthBoardProps) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const query = useDailyTasksPeriod({ view: 'month', year, month });
  const updateTask = useUpdateDailyTask();
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  // Server data that already matches a pending tick replaces it (adjusted during render).
  const serverTasks = query.data?.tasks;
  const [seenTasks, setSeenTasks] = useState(serverTasks);
  if (seenTasks !== serverTasks) {
    setSeenTasks(serverTasks);
    const next = { ...ticks };
    let changed = false;
    for (const task of serverTasks ?? []) {
      if (task.id in next && next[task.id] === task.completed) {
        delete next[task.id];
        changed = true;
      }
    }
    if (changed) setTicks(next);
  }

  const toggle = (task: DailyTask, completed: boolean) => {
    setError(null);
    setTicks((current) => ({ ...current, [task.id]: !completed }));
    updateTask.mutateAsync({ id: task.id, payload: { completed: !completed } }).catch((err: unknown) => {
      setTicks((current) => {
        const next = { ...current };
        delete next[task.id];
        return next;
      });
      setError(mutationErrorMessage(err, t));
    });
  };

  // A Monday-first calendar: the 1st sits under its weekday, and quiet placeholders fill the
  // slots before it and after the last day so every week row is complete.
  const { days, leading, trailing } = useMemo(() => {
    const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const list = Array.from({ length: count }, (_, index) => {
      const day = index + 1;
      const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
      return {
        date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        day,
        weekend: weekday === 0 || weekday === 6,
      };
    });
    const first = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
    return { days: list, leading: first, trailing: (7 - ((first + count) % 7)) % 7 };
  }, [year, month]);

  // 1 January 2024 was a Monday: its week gives the localized weekday names.
  const weekdays = useMemo(
    () => Array.from({ length: 7 }, (_, index) => weekdayShort(2024, 1, index + 1, language)),
    [language],
  );

  const byDate = useMemo(() => {
    const map = new Map<string, DailyTask[]>();
    for (const task of serverTasks ?? []) {
      const merged = task.id in ticks ? { ...task, completed: ticks[task.id]! } : task;
      const list = map.get(task.date);
      if (list) list.push(merged);
      else map.set(task.date, [merged]);
    }
    for (const [date, list] of map) map.set(date, sortDailyTasks(list));
    return map;
  }, [serverTasks, ticks]);

  const all = Array.from(byDate.values()).flat();
  const monthTotal = all.length;
  const monthDone = all.filter((task) => task.completed).length;
  const monthPercent = monthTotal ? Math.round((monthDone / monthTotal) * 100) : 0;
  const activeDays = Array.from(byDate.values()).filter((list) => list.length > 0).length;

  const currentMonth = today.slice(0, 7) === `${year}-${String(month).padStart(2, '0')}`;
  const go = (delta: number) => {
    const next = shiftMonth(year, month, delta);
    onMonthChange(next.year, next.month);
  };

  return (
    <section className="dash-wide space-y-4">
      <div className="dash-card flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-3xl bg-panel p-5 shadow-sm ring-1 ring-line">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted ring-1 ring-line transition hover:text-ink"
            aria-label={t('tasks.board.prevMonth')}
            onClick={() => go(-1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <p className="min-w-[10.5rem] text-center text-base font-semibold text-ink capitalize tabular-nums">
            {formatMonthTitle(year, month, language)}
          </p>
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted ring-1 ring-line transition hover:text-ink"
            aria-label={t('tasks.board.nextMonth')}
            onClick={() => go(1)}
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
          {currentMonth ? null : (
            <button
              type="button"
              className="ml-1 rounded-full px-3 py-2 text-sm font-medium text-brand-500 transition hover:bg-brand-500/10"
              onClick={() => onMonthChange(Number(today.slice(0, 4)), Number(today.slice(5, 7)))}
            >
              {t('tasks.board.thisMonth')}
            </button>
          )}
        </div>

        <div className="flex items-center gap-6">
          <div>
            <p className="text-sm font-semibold text-ink tabular-nums">{activeDays}</p>
            <p className="text-xs text-muted">{t('tasks.board.activeDays')}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Ring percent={monthPercent} className="h-11 w-11" />
              <span className="absolute inset-0 grid place-items-center text-[0.6875rem] font-semibold text-ink tabular-nums">
                {monthPercent}%
              </span>
            </div>
            <div>
              <p className="text-sm font-semibold text-ink tabular-nums">
                {monthDone} / {monthTotal}
              </p>
              <p className="text-xs text-muted">{t('tasks.board.monthDone')}</p>
            </div>
          </div>
        </div>
      </div>

      <TaskMonthStats year={year} month={month} today={today} byDate={byDate} />

      <ErrorMessage message={error ?? undefined} />

      <div className={`transition-opacity ${query.isLoading ? 'opacity-60' : ''}`}>
        <div className="mb-2 grid grid-cols-7 gap-2 px-1 2xl:gap-3" aria-hidden>
          {weekdays.map((name, index) => (
            <p
              key={name}
              className={`px-2 text-[0.6875rem] font-semibold tracking-[0.08em] uppercase ${
                index >= 5 ? 'text-brand-500/80' : 'text-muted'
              }`}
            >
              {name}
            </p>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-2 2xl:gap-3">
          {Array.from({ length: leading }, (_, index) => (
            <div key={`lead-${index}`} className="rounded-2xl border border-dashed border-line bg-ink/[0.015]" aria-hidden />
          ))}

          {days.map((cell) => {
            const isToday = cell.date === today;
            const isPast = cell.date < today;
            const list = byDate.get(cell.date) ?? [];
            const shown = list.length > MAX_SHOWN ? list.slice(0, MAX_SHOWN - 1) : list;
            const hidden = list.length - shown.length;
            const done = list.filter((task) => task.completed).length;
            const complete = list.length > 0 && done === list.length;
            const percent = list.length ? Math.round((done / list.length) * 100) : 0;
            return (
              <div
                key={cell.date}
                className={`dash-card group/day flex min-h-[9.5rem] min-w-0 cursor-pointer flex-col rounded-2xl shadow-sm transition duration-200 hover:-translate-y-px hover:shadow-md 2xl:min-h-[11rem] ${
                  isToday
                    ? 'bg-brand-500/[0.06] ring-1 ring-brand-500/60'
                    : `ring-1 ring-line hover:ring-brand-500/45 ${cell.weekend ? 'bg-ink/[0.025]' : 'bg-panel'}`
                }`}
                onClick={() => onOpenDay(cell.date)}
              >
                <button
                  type="button"
                  className="flex items-center justify-between gap-2 rounded-t-2xl px-3 pt-2.5 pb-1.5 text-left"
                  title={t('tasks.board.openDay')}
                >
                  <span
                    className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${
                      isToday
                        ? 'bg-brand-500 px-1.5 text-on-brand shadow-sm'
                        : isPast
                          ? 'text-muted'
                          : cell.weekend
                            ? 'text-brand-500/90'
                            : 'text-ink'
                    } ${isToday ? '' : '-ml-1'}`}
                  >
                    {cell.day}
                  </span>
                  {list.length ? (
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span className="text-[0.6875rem] font-medium text-muted tabular-nums">
                        {done}/{list.length}
                      </span>
                      <span className="relative" title={`${percent}%`}>
                        <Ring percent={percent} className="h-6 w-6" />
                        {complete ? (
                          <span className="absolute inset-0 grid place-items-center">
                            <Trophy className="h-3 w-3 text-brand-500" aria-hidden />
                          </span>
                        ) : null}
                      </span>
                    </span>
                  ) : null}
                </button>

                <ul className="flex-1 space-y-px px-1.5 pb-2">
                  {shown.map((task) => (
                    <li
                      key={task.id}
                      className="flex items-start gap-2 rounded-lg px-1.5 py-1 transition hover:bg-brand-500/[0.06]"
                      title={task.title}
                    >
                      <span className="flex h-[1.125rem] shrink-0 items-center">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={task.completed}
                          aria-label={task.title}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggle(task, task.completed);
                          }}
                          className={`inline-flex h-4 w-4 items-center justify-center rounded-[0.3125rem] border transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                            task.completed
                              ? 'border-brand-500 bg-brand-500 text-on-brand'
                              : 'border-muted/45 bg-panel hover:border-brand-400 active:scale-90'
                          }`}
                        >
                          <svg
                            viewBox="0 0 12 12"
                            className={`h-2.5 w-2.5 transition ${task.completed ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`}
                            aria-hidden
                          >
                            <path d="M2.5 6.2 5 8.6l4.5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                      </span>
                      <span
                        className={`line-clamp-2 min-w-0 flex-1 text-[0.8125rem] leading-[1.125rem] break-words hyphens-auto ${
                          task.completed ? 'text-muted line-through decoration-brand-500/50' : 'text-ink'
                        }`}
                      >
                        {task.title}
                      </span>
                      {task.important ? (
                        <Flag className="mt-[3px] h-3 w-3 shrink-0 fill-current text-brand-500" aria-hidden />
                      ) : null}
                    </li>
                  ))}
                  {hidden > 0 ? (
                    <li className="px-1.5 pt-0.5">
                      <span className="inline-flex rounded-full bg-brand-500/10 px-2 py-0.5 text-[0.6875rem] font-semibold text-brand-500 tabular-nums transition group-hover/day:bg-brand-500/15">
                        +{hidden}
                      </span>
                    </li>
                  ) : null}
                </ul>

              </div>
            );
          })}

          {Array.from({ length: trailing }, (_, index) => (
            <div key={`trail-${index}`} className="rounded-2xl border border-dashed border-line bg-ink/[0.015]" aria-hidden />
          ))}
        </div>
      </div>

      <p className="text-xs text-muted">{t('tasks.board.monthHint')}</p>
    </section>
  );
}
