import { useTranslation } from 'react-i18next';
import { Activity } from 'lucide-react';
import { hoursLabel } from '@/features/diary/format';
import { moodSoft, weatherFor } from '@/features/diary/weather';
import type { AppLanguage } from '@/i18n';
import type { DiaryDayFact } from '@/types/diary';
import { formatDayMonth } from '@/utils/date';

const W = 700;
const H = 220;
const PAD_L = 8;
const PAD_R = 8;
const PAD_T = 16;
const PAD_B = 26;

/**
 * Four weeks: bars are the hours of task work (tinted with the day's weather), the dashed line is
 * the usual day, the line with dots is energy. Overwork shows as tall bars with the line going down.
 */
export function LoadEnergyChart({ days, normMinutes }: { days: DiaryDayFact[]; normMinutes: number | null }) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const maxMinutes = Math.max(240, (normMinutes ?? 0) * 1.6, ...days.map((day) => day.minutes));
  const plotH = H - PAD_T - PAD_B;
  const step = (W - PAD_L - PAD_R) / days.length;
  const barW = Math.max(6, step * 0.62);
  const x = (i: number) => PAD_L + step * i + step / 2;
  const yMinutes = (minutes: number) => PAD_T + plotH * (1 - minutes / maxMinutes);
  const yEnergy = (energy: number) => PAD_T + plotH * (1 - (energy - 0.5) / 5);

  const energyPoints = days
    .map((day, i) => (day.energy ? { i, y: yEnergy(day.energy), energy: day.energy } : null))
    .filter((point): point is { i: number; y: number; energy: number } => point !== null);
  const path = energyPoints
    .map((point, n) => `${n === 0 || point.i - energyPoints[n - 1]!.i > 3 ? 'M' : 'L'}${x(point.i)},${point.y}`)
    .join(' ');
  const hasData = days.some((day) => day.minutes > 0 || day.energy);

  return (
    <section className="dash-card rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="dash-title">
          <Activity className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
          {t('diary.stats.chartTitle')}
        </h2>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-ink/25" aria-hidden />
            {t('diary.stats.legendWork')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded bg-brand-500" aria-hidden />
            {t('diary.stats.legendEnergy')}
          </span>
          {normMinutes ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0 w-4 border-t border-dashed border-muted" aria-hidden />
              {t('diary.stats.legendNorm', { time: hoursLabel(normMinutes, t) })}
            </span>
          ) : null}
        </div>
      </div>
      {hasData ? (
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 h-auto w-full" role="img" aria-label={t('diary.stats.chartTitle')}>
          {days.map((day, i) => {
            const weather = weatherFor(day.mood, day.date);
            const top = yMinutes(day.minutes);
            const label = `${formatDayMonth(day.date, language)}: ${hoursLabel(day.minutes, t)}${
              weather ? ` · ${t(`diary.weather.${weather.label}`)}` : ''
            }${day.energy ? ` · ${t('diary.energy.value', { value: day.energy })}` : ''}`;
            return (
              <g key={day.date}>
                <title>{label}</title>
                <rect x={x(i) - step / 2} y={PAD_T} width={step} height={plotH} fill="transparent" />
                {day.minutes > 0 ? (
                  <rect
                    x={x(i) - barW / 2}
                    y={top}
                    width={barW}
                    height={PAD_T + plotH - top}
                    rx={3}
                    style={{ fill: weather ? moodSoft(weather.value, 55) : undefined }}
                    className={weather ? undefined : 'fill-ink/10'}
                  />
                ) : null}
                {i % 7 === days.length % 7 || i === days.length - 1 ? (
                  <text x={x(i)} y={H - 8} textAnchor="middle" className="fill-muted text-[0.6875rem]">
                    {formatDayMonth(day.date, language)}
                  </text>
                ) : null}
              </g>
            );
          })}
          {normMinutes ? (
            <line
              x1={PAD_L}
              x2={W - PAD_R}
              y1={yMinutes(normMinutes)}
              y2={yMinutes(normMinutes)}
              strokeDasharray="5 5"
              className="stroke-muted"
              strokeWidth={1}
            />
          ) : null}
          {path ? <path d={path} fill="none" strokeWidth={2.25} strokeLinejoin="round" className="stroke-brand-500" /> : null}
          {energyPoints.map((point) => (
            <circle
              key={point.i}
              cx={x(point.i)}
              cy={point.y}
              r={3.5}
              strokeWidth={2}
              className="fill-panel stroke-brand-500"
              style={point.energy <= 2 ? { fill: 'var(--app-brand-500)' } : undefined}
            />
          ))}
        </svg>
      ) : (
        <p className="mt-4 rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
          {t('diary.stats.chartEmpty')}
        </p>
      )}
    </section>
  );
}
