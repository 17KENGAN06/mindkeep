import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowDownRight, ArrowUpRight, CalendarCheck2, Minus, Star } from 'lucide-react';
import { hoursLabel } from '@/features/diary/format';
import { moodColor, moodSoft, weatherFor } from '@/features/diary/weather';
import type { AppLanguage } from '@/i18n';
import type { DiaryDayFact, DiaryWeek } from '@/types/diary';
import { formatDayMonth, shiftDateKey, weekdayLong } from '@/utils/date';

function percent(week: DiaryWeek): number | null {
  return week.goalsTotal > 0 ? Math.round((week.goalsDone / week.goalsTotal) * 100) : null;
}

function Trend({ now, before, unit = '' }: { now: number | null; before: number | null; unit?: string }) {
  const { i18n } = useTranslation();
  if (now === null || before === null) return null;
  const diff = Math.round((now - before) * 10) / 10;
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : Minus;
  const tone = diff > 0 ? 'text-brand-500' : 'text-muted';
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums ${tone}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {diff > 0 ? '+' : ''}
      {diff.toLocaleString(i18n.resolvedLanguage)}
      {unit}
    </span>
  );
}

/** Last week against the week before: goals, work, energy, and the week's weather. */
export function WeekSummaryCard({
  last,
  previous,
  days,
}: {
  last: DiaryWeek;
  previous: DiaryWeek;
  days: DiaryDayFact[];
}) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const byDate = new Map(days.map((day) => [day.date, day]));
  const weekDays = Array.from({ length: 7 }, (_, i) => shiftDateKey(last.from, i));
  const nowPct = percent(last);
  const beforePct = percent(previous);
  const empty = last.goalsTotal === 0 && last.marked === 0 && last.minutes === 0;

  return (
    <section className="dash-card rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="dash-title">
          <CalendarCheck2 className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
          {t('diary.stats.weekTitle')}
        </h2>
        <span className="text-xs text-muted">
          {formatDayMonth(last.from, language)} – {formatDayMonth(last.to, language)}
        </span>
      </div>

      {empty ? (
        <p className="mt-3 text-sm text-muted">{t('diary.stats.weekEmpty')}</p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-7 gap-1.5">
            {weekDays.map((key) => {
              const weather = weatherFor(byDate.get(key)?.mood, key);
              const Icon = weather?.Icon;
              return (
                <Link
                  key={key}
                  to={`/diary?date=${key}`}
                  title={weekdayLong(key, language)}
                  className={`flex aspect-square items-center justify-center rounded-full no-underline transition hover:scale-105 ${
                    weather ? '' : 'border border-dashed border-line'
                  } ${key === last.bestDay ? 'ring-2 ring-brand-500/60 ring-offset-2 ring-offset-panel' : ''}`}
                  style={weather ? { backgroundColor: moodSoft(weather.value, 24), color: moodColor(weather.value) } : undefined}
                >
                  {Icon ? <Icon className="h-1/2 w-1/2" strokeWidth={1.9} aria-hidden /> : null}
                  <span className="sr-only">{weekdayLong(key, language)}</span>
                </Link>
              );
            })}
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-ink/[0.04] px-3 py-2.5">
              <dt className="text-[0.6875rem] text-muted">{t('diary.stats.goalsClosed')}</dt>
              <dd className="mt-0.5 flex items-baseline gap-2">
                <span className="text-lg font-semibold text-ink tabular-nums">{nowPct === null ? '—' : `${nowPct}%`}</span>
                <Trend now={nowPct} before={beforePct} unit="%" />
              </dd>
            </div>
            <div className="rounded-2xl bg-ink/[0.04] px-3 py-2.5">
              <dt className="text-[0.6875rem] text-muted">{t('diary.stats.work')}</dt>
              <dd className="mt-0.5 flex items-baseline gap-2">
                <span className="text-lg font-semibold text-ink tabular-nums">{hoursLabel(last.minutes, t)}</span>
              </dd>
            </div>
            <div className="rounded-2xl bg-ink/[0.04] px-3 py-2.5">
              <dt className="text-[0.6875rem] text-muted">{t('diary.stats.tasksDone')}</dt>
              <dd className="mt-0.5 flex items-baseline gap-2">
                <span className="text-lg font-semibold text-ink tabular-nums">{last.tasksDone}</span>
                <Trend now={last.tasksDone} before={previous.tasksDone} />
              </dd>
            </div>
            <div className="rounded-2xl bg-ink/[0.04] px-3 py-2.5">
              <dt className="text-[0.6875rem] text-muted">{t('diary.stats.energy')}</dt>
              <dd className="mt-0.5 flex items-baseline gap-2">
                <span className="text-lg font-semibold text-ink tabular-nums">
                  {last.energyAvg === null ? '—' : t('diary.energy.value', { value: last.energyAvg.toLocaleString(language) })}
                </span>
                <Trend now={last.energyAvg} before={previous.energyAvg} />
              </dd>
            </div>
          </dl>

          {last.bestDay ? (
            <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted">
              <Star className="h-4 w-4 text-brand-500" aria-hidden />
              {t('diary.stats.bestDay', { day: weekdayLong(last.bestDay, language) })}
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
