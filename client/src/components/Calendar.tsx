import {
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { de, enUS, es, fi, fr, it, pl, ru, uk } from 'date-fns/locale';
import { ChevronDown, ChevronLeft, ChevronRight, Flag } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import type { AppLanguage } from '@/i18n';
import type { CalendarDaySummary } from '@/types/calendar';
import { useAccountToday } from '@/features/time/useAccountToday';

const locales = { uk, ru, en: enUS, pl, de, fr, it, es, fi } as const;

type CalendarProps = {
  year: number;
  month: number;
  selectedDate: string | null;
  days: CalendarDaySummary[];
  onMonthChange: (year: number, month: number) => void;
  onSelectDate: (date: string) => void;
  /** Starts as one week; the month opens from the title, so the page's content stays on top. */
  compact?: boolean;
  /**
   * Opt-in progress per day (`YYYY-MM-DD` → meter). With it the week strip draws
   * weekday + date tiles with a ring and a caption (Nutrition: calories vs goal).
   */
  meters?: Record<string, DayMeter>;
  /** With `meters`: a line under the week strip, given the shown week's dates (`YYYY-MM-DD`). */
  weekFooter?: (dates: string[]) => ReactNode;
};

export type DayMeter = {
  /** 0–100+, how far the day got towards its goal. */
  percent: number;
  over?: boolean;
  /** Short value under the ring, e.g. "1 840". */
  value?: string;
  /** Unit after the value on wide screens, e.g. "kcal". */
  unit?: string;
};

function MeterRing({ percent, over }: { percent: number; over: boolean }) {
  const r = 21;
  const c = 2 * Math.PI * r;
  const shown = percent <= 0 ? 0 : Math.max(4, Math.min(100, percent));
  return (
    <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
      <circle cx="24" cy="24" r={r} fill="none" strokeWidth="3" className="stroke-line" />
      {shown > 0 ? (
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${(shown / 100) * c} ${c}`}
          className={`transition-[stroke-dasharray] duration-500 ${over ? 'stroke-red-500' : 'stroke-brand-500'}`}
        />
      ) : null}
    </svg>
  );
}

type DayStatus = 'overdue' | 'pending' | 'completed' | 'skipped' | 'none';

const wash: Record<DayStatus, string> = {
  overdue: 'bg-ink/[0.05] hover:bg-ink/[0.08]',
  pending: 'bg-brand-500/[0.05] hover:bg-brand-500/[0.09]',
  completed: 'bg-brand-500/[0.12] hover:bg-brand-500/[0.17]',
  skipped: 'bg-brand-50/60 hover:bg-brand-50',
  none: 'bg-transparent hover:bg-brand-50/50',
};

const pill: Record<Exclude<DayStatus, 'none'>, string> = {
  overdue: 'bg-transparent text-ink ring-ink/45',
  pending: 'bg-brand-500/15 text-brand-500 ring-brand-500/30',
  completed: 'bg-brand-500 text-on-brand ring-brand-500',
  skipped: 'bg-line/70 text-muted ring-line',
};

function dayStatus(summary?: CalendarDaySummary): DayStatus {
  if (!summary || summary.total === 0) return 'none';
  if (summary.overdue > 0) return 'overdue';
  if (summary.pending > 0) return 'pending';
  if (summary.completed > 0) return 'completed';
  if (summary.skipped > 0) return 'skipped';
  return 'none';
}

function StatusMix({ summary }: { summary: CalendarDaySummary }) {
  const parts = [
    { key: 'overdue', n: summary.overdue, className: 'bg-ink/45' },
    { key: 'pending', n: summary.pending, className: 'bg-brand-500/45' },
    { key: 'completed', n: summary.completed, className: 'bg-brand-500' },
  ].filter((part) => part.n > 0);

  if (parts.length < 2) return null;

  return (
    <span className="flex h-1 w-7 overflow-hidden rounded-full bg-line/50" aria-hidden>
      {parts.map((part) => (
        <span
          key={part.key}
          className={`h-full min-w-[3px] ${part.className}`}
          style={{ flexGrow: part.n, flexBasis: 0 }}
        />
      ))}
    </span>
  );
}

function CountMark({ summary, dimmed }: { summary: CalendarDaySummary; dimmed: boolean }) {
  const status = dayStatus(summary);
  if (status === 'none') return null;

  return (
    <span className={`mt-auto flex flex-col items-center gap-1 ${dimmed ? 'opacity-50' : ''}`}>
      <StatusMix summary={summary} />
      <span
        className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[0.625rem] font-bold tabular-nums ring-1 sm:h-[1.35rem] sm:min-w-[1.35rem] sm:text-[0.6875rem] ${pill[status]}`}
      >
        {summary.total}
      </span>
    </span>
  );
}

export function Calendar({
  year,
  month,
  selectedDate,
  days,
  onMonthChange,
  onSelectDate,
  compact = false,
  meters,
  weekFooter,
}: CalendarProps) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const locale = locales[language] ?? enUS;
  const { today: todayKey } = useAccountToday();

  const monthDate = new Date(year, month - 1, 1);
  const [expanded, setExpanded] = useState(false);
  const weekOnly = compact && !expanded;
  const tiles = weekOnly && meters != null;
  // The week on show: follows the picked day, and the arrows move it on their own.
  const [anchor, setAnchor] = useState(selectedDate ?? todayKey);
  const [anchorFor, setAnchorFor] = useState(selectedDate);
  if (selectedDate !== anchorFor) {
    setAnchorFor(selectedDate);
    if (selectedDate) setAnchor(selectedDate);
  }
  const moveWeek = (weeks: number) => {
    const next = addWeeks(parseISO(anchor), weeks);
    setAnchor(format(next, 'yyyy-MM-dd'));
    if (next.getFullYear() !== year || next.getMonth() + 1 !== month) {
      onMonthChange(next.getFullYear(), next.getMonth() + 1);
    }
  };
  const gridStart = startOfWeek(startOfMonth(monthDate), { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(monthDate), { weekStartsOn: 1 });
  const gridDays = weekOnly
    ? eachDayOfInterval({
        start: startOfWeek(parseISO(anchor), { weekStartsOn: 1 }),
        end: endOfWeek(parseISO(anchor), { weekStartsOn: 1 }),
      })
    : eachDayOfInterval({ start: gridStart, end: gridEnd });

  const weekdayLabels = eachDayOfInterval({
    start: gridStart,
    end: endOfWeek(gridStart, { weekStartsOn: 1 }),
  }).map((day) => format(day, 'EE', { locale }));

  const summaryByDate = new Map(days.map((day) => [day.date, day]));
  const selected = selectedDate ? parseISO(selectedDate) : null;
  const showImportantLegend = days.some((day) => (day.important ?? 0) > 0);

  return (
    <div className="rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5">
      <div className={`${weekOnly ? 'mb-2' : 'mb-4'} flex items-center justify-between gap-2`}>
        <Button
          type="button"
          variant="ghost"
          aria-label={t('calendar.prevMonth')}
          onClick={() => {
            if (weekOnly) {
              moveWeek(-1);
              return;
            }
            const prev = subMonths(monthDate, 1);
            onMonthChange(prev.getFullYear(), prev.getMonth() + 1);
          }}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        {compact ? (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={expanded ? t('calendar.showWeek') : t('calendar.showMonth')}
            onClick={() => setExpanded((value) => !value)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-base font-semibold capitalize text-ink transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            {format(weekOnly ? parseISO(anchor) : monthDate, 'LLLL yyyy', { locale })}
            <ChevronDown
              className={`h-4 w-4 text-muted transition-transform ${expanded ? 'rotate-180' : ''}`}
              aria-hidden
            />
          </button>
        ) : (
          <h2 className="text-base font-semibold capitalize text-ink">
            {format(monthDate, 'LLLL yyyy', { locale })}
          </h2>
        )}
        <Button
          type="button"
          variant="ghost"
          aria-label={t('calendar.nextMonth')}
          onClick={() => {
            if (weekOnly) {
              moveWeek(1);
              return;
            }
            const next = addMonths(monthDate, 1);
            onMonthChange(next.getFullYear(), next.getMonth() + 1);
          }}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {tiles ? null : (
        <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[0.6875rem] font-medium text-muted sm:text-xs">
          {weekdayLabels.map((label) => (
            <div key={label} className="py-1">
              {label}
            </div>
          ))}
        </div>
      )}

      <div className={`grid grid-cols-7 ${tiles ? 'gap-1 sm:gap-2 lg:gap-3' : 'gap-1'}`}>
        {gridDays.map((day) => {
          const key = format(day, 'yyyy-MM-dd');
          const summary = summaryByDate.get(key);
          const inMonth = weekOnly || isSameMonth(day, monthDate);
          const isSelected = selected ? isSameDay(day, selected) : false;
          const isToday = key === todayKey;
          const important = summary?.important ?? 0;
          const status = dayStatus(summary);

          if (tiles) {
            const meter = meters?.[key];
            const percent = meter?.percent ?? 0;
            const over = meter?.over ?? false;
            const dayLabel = format(day, 'EEEE, d MMMM', { locale });
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectDate(key)}
                aria-current={isToday ? 'date' : undefined}
                aria-pressed={isSelected}
                aria-label={
                  meter?.value
                    ? `${dayLabel}: ${meter.value}${meter.unit ? ` ${meter.unit}` : ''}`
                    : dayLabel
                }
                className={`group flex min-w-0 flex-col items-center gap-1.5 rounded-2xl px-0.5 py-2 ring-1 transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 sm:gap-2 sm:py-3 ${
                  isSelected
                    ? 'bg-brand-500/[0.08] shadow-sm ring-2 ring-brand-500'
                    : isToday
                      ? 'bg-surface ring-brand-500/40 hover:-translate-y-0.5 hover:shadow-md'
                      : 'bg-surface/60 ring-line hover:-translate-y-0.5 hover:bg-surface hover:shadow-md hover:ring-brand-500/30'
                }`}
              >
                <span
                  className={`text-[0.625rem] font-semibold uppercase tracking-wider sm:text-[0.6875rem] ${
                    isSelected || isToday ? 'text-brand-500' : 'text-muted'
                  }`}
                >
                  {format(day, 'EEEEEE', { locale })}
                </span>
                <span className="relative inline-flex h-10 w-10 items-center justify-center sm:h-12 sm:w-12 lg:h-14 lg:w-14">
                  <MeterRing percent={percent} over={over} />
                  <span
                    className={`relative inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold tabular-nums sm:h-8 sm:w-8 sm:text-base lg:h-10 lg:w-10 lg:text-lg ${
                      isToday ? 'bg-brand-500 text-on-brand shadow-sm' : 'text-ink'
                    }`}
                  >
                    {format(day, 'd')}
                  </span>
                </span>
                <span
                  className={`flex h-4 max-w-full items-baseline justify-center gap-1 truncate px-0.5 text-[0.625rem] font-semibold tabular-nums sm:text-xs ${
                    !meter?.value ? 'text-muted/50' : over ? 'text-red-500' : 'text-ink/80'
                  }`}
                >
                  {meter?.value ?? '—'}
                  {meter?.value && meter.unit ? (
                    <span className="hidden font-medium text-muted xl:inline">{meter.unit}</span>
                  ) : null}
                </span>
              </button>
            );
          }

          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDate(key)}
              aria-current={isToday ? 'date' : undefined}
              aria-pressed={isSelected}
              aria-label={
                summary && summary.total > 0
                  ? important > 0
                    ? t('calendar.cellAriaImportant', {
                        day: format(day, 'd MMMM', { locale }),
                        count: summary.total,
                        important,
                      })
                    : t('calendar.cellAria', {
                        day: format(day, 'd MMMM', { locale }),
                        count: summary.total,
                      })
                  : format(day, 'd MMMM', { locale })
              }
              // Room for the day number, the status rail and the count, with a gap between them,
              // in the week strip as well as in the month.
              className={`relative flex min-h-[4.75rem] flex-col items-center gap-1.5 rounded-2xl px-1 py-1.5 transition ring-1 ring-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                wash[status]
              } ${inMonth ? '' : 'opacity-55'} ${
                isSelected
                  ? '!ring-2 !ring-brand-500'
                  : important > 0
                    ? 'ring-brand-500/35'
                    : isToday
                      ? 'ring-brand-500/35'
                      : ''
              }`}
            >
              {important > 0 ? (
                <Flag
                  className="absolute top-1.5 right-1 h-3 w-3 fill-brand-500 text-brand-500"
                  aria-hidden
                />
              ) : null}
              <span
                className={`inline-flex h-6 w-6 items-center justify-center text-xs font-semibold tabular-nums sm:h-7 sm:w-7 sm:text-sm ${
                  isToday
                    ? 'rounded-full bg-brand-500 font-bold text-surface'
                    : inMonth
                      ? 'text-ink'
                      : 'text-muted'
                }`}
              >
                {format(day, 'd')}
              </span>
              {summary && summary.total > 0 ? (
                <CountMark summary={summary} dimmed={!inMonth} />
              ) : (
                <span className="mt-auto h-5" aria-hidden />
              )}
            </button>
          );
        })}
      </div>

      {tiles && weekFooter ? (
        <div className="mt-3 border-t border-line/70 pt-3 sm:mt-4">
          {weekFooter(gridDays.map((day) => format(day, 'yyyy-MM-dd')))}
        </div>
      ) : null}

      {weekOnly ? null : (
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-5 min-w-5 rounded-full ring-1 ring-ink/45" />
          {t('calendar.legend.overdue')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-5 min-w-5 rounded-full bg-brand-500/15 ring-1 ring-brand-500/30" />
          {t('calendar.legend.pending')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-5 min-w-5 rounded-full bg-brand-500 ring-1 ring-brand-500" />
          {t('calendar.legend.completed')}
        </span>
        {showImportantLegend ? (
          <span className="inline-flex items-center gap-1.5">
            <Flag className="h-3.5 w-3.5 fill-brand-500 text-brand-500" aria-hidden />
            {t('calendar.legend.important')}
          </span>
        ) : null}
      </div>
      )}
    </div>
  );
}
