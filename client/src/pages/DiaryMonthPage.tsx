import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, NotebookPen } from 'lucide-react';
import { DiaryTabs } from '@/components/diary/DiaryTabs';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Loader } from '@/components/ui/Loader';
import { useDiaryRange } from '@/features/diary/useDiary';
import { moodColor, moodSoft, weatherFor, weatherScale } from '@/features/diary/weather';
import { useAccountToday } from '@/features/time/useAccountToday';
import type { AppLanguage } from '@/i18n';
import type { DiaryRangeDay } from '@/types/diary';
import { formatMonthTitle, monthCells, weekdayLabels } from '@/utils/date';

const MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])$/;

function shiftMonth(year: number, month: number, delta: number) {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

function monthParam(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/** The month of inner weather: every marked day is a coloured circle. */
export function DiaryMonthPage() {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const { today, year: thisYear, month: thisMonth } = useAccountToday();
  const [searchParams, setSearchParams] = useSearchParams();
  const asked = searchParams.get('month');
  const current = monthParam(thisYear, thisMonth);
  const shown = asked && MONTH_KEY.test(asked) && asked <= current ? asked : current;
  const year = Number(shown.slice(0, 4));
  const month = Number(shown.slice(5, 7));
  const isCurrent = shown === current;

  const cells = useMemo(() => monthCells(year, month), [year, month]);
  const from = cells[0]!.date;
  const to = cells[cells.length - 1]!.date;
  const { data, isLoading, isError } = useDiaryRange(from, to);

  const byDate = useMemo(() => new Map((data ?? []).map((day) => [day.date, day])), [data]);
  const inMonth = useMemo(
    () => (data ?? []).filter((day) => day.date.startsWith(shown) && day.mood !== null),
    [data, shown],
  );
  // Names follow the season of the month shown (snow and blizzard in winter).
  const scale = weatherScale(`${shown}-01`);
  const counts = scale.map((item) => ({ ...item, count: inMonth.filter((day) => day.mood === item.value).length }));
  const energyDays = (data ?? []).filter((day) => day.date.startsWith(shown) && day.energy !== null);
  const energyAvg =
    energyDays.length > 0 ? energyDays.reduce((sum, day) => sum + (day.energy ?? 0), 0) / energyDays.length : null;
  const brightDays = inMonth.filter((day) => (day.mood ?? 0) >= 4).length;

  const goTo = (delta: number) => {
    const next = shiftMonth(year, month, delta);
    const key = monthParam(next.year, next.month);
    setSearchParams(key >= current ? {} : { month: key });
  };

  return (
    <div className="space-y-5">
      <DiaryTabs />

      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold capitalize tracking-tight text-ink">{formatMonthTitle(year, month, language)}</h1>
          <p className="mt-1 text-sm text-muted">{t('diary.month.subtitle')}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => goTo(-1)} aria-label={t('diary.month.prev')}>
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => goTo(1)} disabled={isCurrent} aria-label={t('diary.month.next')}>
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </section>

      {isError ? <ErrorMessage message={t('diary.loadError')} /> : null}

      <div className="grid min-w-0 gap-5 lg:grid-cols-12 lg:items-start">
        <section className="dash-card min-w-0 rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-6 lg:col-span-8">
          {isLoading ? (
            <Loader />
          ) : (
            <>
              <div className="mx-auto grid max-w-lg grid-cols-7 gap-1.5 text-center text-[0.6875rem] font-medium text-muted sm:gap-2.5">
                {weekdayLabels(language).map((label) => (
                  <span key={label} className="capitalize">{label}</span>
                ))}
              </div>
              <div className="mx-auto mt-2 grid max-w-lg grid-cols-7 gap-1.5 sm:gap-2.5">
                {cells.map((cell) => (
                  <DayCircle
                    key={cell.date}
                    date={cell.date}
                    day={cell.day}
                    entry={byDate.get(cell.date)}
                    inMonth={cell.inMonth}
                    isToday={cell.date === today}
                    future={cell.date > today}
                  />
                ))}
              </div>
              <div className="mx-auto mt-5 flex max-w-lg flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
                {[...scale].reverse().map(({ value, key, label, Icon }) => (
                  <span key={key} className="inline-flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5" style={{ color: moodColor(value) }} aria-hidden />
                    {t(`diary.weather.${label}`)}
                  </span>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="dash-card min-w-0 rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5 lg:col-span-4">
          <h2 className="dash-title">{t('diary.month.climate')}</h2>
          {inMonth.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{t('diary.month.empty')}</p>
          ) : (
            <>
              <p className="mt-3 text-sm text-muted">
                {t('diary.month.brightLine', { bright: brightDays, total: inMonth.length })}
              </p>
              <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-ink/[0.05]">
                {[...counts].reverse().map(({ value, key, count }) =>
                  count > 0 ? (
                    <span
                      key={key}
                      className="h-full transition-[width] duration-500"
                      style={{ width: `${(count / inMonth.length) * 100}%`, backgroundColor: moodColor(value) }}
                    />
                  ) : null,
                )}
              </div>
              <ul className="mt-4 space-y-1.5">
                {[...counts].reverse().map(({ value, key, label, Icon, count }) => (
                  <li key={key} className="flex items-center gap-2.5 text-sm">
                    <span
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full"
                      style={{ backgroundColor: moodSoft(value), color: moodColor(value) }}
                    >
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="flex-1 text-muted">{t(`diary.weather.${label}`)}</span>
                    <span className="font-semibold tabular-nums text-ink">{count}</span>
                  </li>
                ))}
              </ul>
              {energyAvg !== null ? (
                <p className="mt-4 border-t border-line pt-3 text-sm text-muted">
                  {t('diary.month.energyAvg', { value: energyAvg.toLocaleString(language, { maximumFractionDigits: 1 }) })}
                </p>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function DayCircle({
  date,
  day,
  entry,
  inMonth,
  isToday,
  future,
}: {
  date: string;
  day: number;
  entry: DiaryRangeDay | undefined;
  inMonth: boolean;
  isToday: boolean;
  future: boolean;
}) {
  const { t } = useTranslation();
  const weather = weatherFor(entry?.mood, date);
  const base = `relative flex aspect-square w-full items-center justify-center rounded-full text-xs font-semibold tabular-nums transition ${
    inMonth ? '' : 'opacity-35'
  } ${isToday ? 'ring-2 ring-brand-500 ring-offset-2 ring-offset-panel' : ''}`;
  const content = (
    <>
      {weather ? <weather.Icon className="h-[45%] w-[45%]" strokeWidth={1.9} aria-hidden /> : day}
      {entry?.hasText ? (
        <NotebookPen className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-panel p-px text-muted" aria-hidden />
      ) : null}
    </>
  );
  const label = weather ? `${date}: ${t(`diary.weather.${weather.label}`)}` : date;

  if (future) {
    return <span className={`${base} text-muted/60`}>{day}</span>;
  }
  return (
    <Link
      to={`/diary?date=${date}`}
      aria-label={label}
      title={label}
      className={`${base} no-underline hover:scale-[1.06] ${weather ? '' : 'border border-dashed border-line text-muted hover:text-ink'}`}
      style={weather ? { backgroundColor: moodSoft(weather.value, 26), color: moodColor(weather.value) } : undefined}
    >
      {content}
    </Link>
  );
}
