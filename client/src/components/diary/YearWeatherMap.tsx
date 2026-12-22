import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarRange } from 'lucide-react';
import { useDiaryRange } from '@/features/diary/useDiary';
import { moodColor, weatherFor, weatherScale } from '@/features/diary/weather';
import type { AppLanguage } from '@/i18n';
import { formatMonthShort, shiftDateKey } from '@/utils/date';

/** ISO weekday of a YYYY-MM-DD key, 0 = Monday … 6 = Sunday. */
function mondayIndex(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return (new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay() + 6) % 7;
}

/** A year of inner weather: one dot per day, weeks as columns (the newest on the right). */
export function YearWeatherMap({ today }: { today: string }) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  // Start on a Monday so every column is one week; 53 weeks end with the current one.
  const start = shiftDateKey(today, -(52 * 7 + mondayIndex(today)));
  const { data } = useDiaryRange(start, today);
  const byDate = useMemo(() => new Map((data ?? []).map((day) => [day.date, day])), [data]);

  const weeks = useMemo(() => {
    const columns: string[][] = [];
    for (let key = start; key <= today; key = shiftDateKey(key, 1)) {
      if (mondayIndex(key) === 0) columns.push([]);
      columns.at(-1)!.push(key);
    }
    return columns;
  }, [start, today]);

  const marked = (data ?? []).filter((day) => day.mood !== null).length;

  return (
    <section className="dash-card rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="dash-title">
          <CalendarRange className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
          {t('diary.stats.yearTitle')}
        </h2>
        <span className="text-xs text-muted">{t('diary.stats.yearMarked', { count: marked })}</span>
      </div>
      <div className="-mx-1 mt-3 overflow-x-auto p-1">
        <div className="flex min-w-[35rem] flex-col gap-1">
          <div className="flex gap-[3px] text-[0.625rem] text-muted">
            {weeks.map((week) => {
              const first = week.find((key) => key.endsWith('-01')) ?? null;
              return (
                <span key={week[0]} className="min-w-0 flex-1 overflow-visible whitespace-nowrap capitalize">
                  {first ? formatMonthShort(Number(first.slice(0, 4)), Number(first.slice(5, 7)), language) : ''}
                </span>
              );
            })}
          </div>
          <div className="flex gap-[3px]">
            {weeks.map((week, column) => (
              <div key={week[0]} className="flex min-w-0 flex-1 flex-col gap-[3px]">
                {column === 0
                  ? Array.from({ length: mondayIndex(week[0]!) }, (_, i) => <span key={i} className="aspect-square w-full" />)
                  : null}
                {week.map((key) => {
                  const weather = weatherFor(byDate.get(key)?.mood, key);
                  const title = weather ? `${key}: ${t(`diary.weather.${weather.label}`)}` : key;
                  return (
                    <Link
                      key={key}
                      to={`/diary?date=${key}`}
                      title={title}
                      aria-label={title}
                      className={`aspect-square w-full rounded-full transition hover:scale-125 ${
                        weather ? '' : 'bg-ink/[0.035]'
                      } ${key === today ? 'ring-2 ring-brand-500 ring-offset-1 ring-offset-panel' : ''}`}
                      style={weather ? { backgroundColor: moodColor(weather.value) } : undefined}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
        {[...weatherScale(today)].reverse().map(({ value, key, label }) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: moodColor(value) }} aria-hidden />
            {t(`diary.weather.${label}`)}
          </span>
        ))}
      </div>
    </section>
  );
}
