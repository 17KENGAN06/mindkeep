import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen, CalendarCheck, Droplets, Flame, Footprints, Repeat, Scale, Target, type LucideIcon } from 'lucide-react';
import type { DiarySummary } from '@/types/diary';

function hoursLabel(minutes: number, t: (key: string, options?: Record<string, unknown>) => string): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return t('diary.summary.minutes', { m });
  if (m === 0) return t('diary.summary.hours', { h });
  return t('diary.summary.hoursMinutes', { h, m });
}

/** Ring of goals closed that day. */
function GoalsRing({ done, total }: { done: number; total: number }) {
  const { t } = useTranslation();
  const radius = 34;
  const length = 2 * Math.PI * radius;
  const share = total > 0 ? Math.min(1, done / total) : 0;
  return (
    <div className="relative h-24 w-24 shrink-0">
      <svg viewBox="0 0 80 80" className="h-24 w-24 -rotate-90" aria-hidden>
        <circle cx="40" cy="40" r={radius} fill="none" stroke="currentColor" strokeWidth="7" className="text-ink/[0.07]" />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - share)}
          className="text-brand-500 transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-semibold text-ink tabular-nums">
          {done}
          <span className="text-sm text-muted">/{total}</span>
        </span>
        <span className="text-[10px] text-muted">{t('diary.summary.goalsShort')}</span>
      </div>
    </div>
  );
}

function Row({
  Icon,
  label,
  value,
  met,
  to,
}: {
  Icon: LucideIcon;
  label: string;
  value: ReactNode;
  met?: boolean;
  to: string;
}) {
  return (
    <li>
      <Link
        to={to}
        className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm no-underline transition hover:bg-brand-500/[0.05]"
      >
        <Icon className={`h-4 w-4 shrink-0 ${met ? 'text-brand-500' : 'text-muted'}`} aria-hidden />
        <span className="min-w-0 flex-1 truncate text-muted">{label}</span>
        <span className={`shrink-0 font-semibold tabular-nums ${met ? 'text-brand-500' : 'text-ink'}`}>{value}</span>
      </Link>
    </li>
  );
}

export function DaySummaryCard({ summary }: { summary: DiarySummary }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? 'en';
  const { tasks, habits, reviews, nutrition, goals } = summary;
  const nothing = goals.total === 0 && !reviews?.done && !nutrition?.weightKg;

  return (
    <section className="dash-card rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5">
      <h2 className="dash-title">
        <Target className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
        {t('diary.summary.title')}
      </h2>
      <div className="mt-4 flex items-center gap-4">
        <GoalsRing done={goals.done} total={goals.total} />
        <p className="text-sm text-muted">
          {goals.total === 0
            ? t('diary.summary.noGoals')
            : goals.done === goals.total
              ? t('diary.summary.allGoals')
              : t('diary.summary.goalsLine', { done: goals.done, total: goals.total })}
        </p>
      </div>
      {nothing ? null : (
        <ul className="mt-3 space-y-0.5">
          {tasks && tasks.total > 0 ? (
            <Row
              Icon={CalendarCheck}
              label={t('diary.summary.tasks', { time: hoursLabel(tasks.minutesDone, t) })}
              value={`${tasks.done}/${tasks.total}`}
              met={tasks.done === tasks.total}
              to="/tasks"
            />
          ) : null}
          {habits && habits.total > 0 ? (
            <Row
              Icon={Repeat}
              label={t('diary.summary.habits')}
              value={`${habits.done}/${habits.total}`}
              met={habits.done === habits.total}
              to="/habits"
            />
          ) : null}
          {reviews && (reviews.done > 0 || reviews.due > 0) ? (
            <Row Icon={BookOpen} label={t('diary.summary.reviews')} value={reviews.done} met={reviews.done >= reviews.due} to="/review" />
          ) : null}
          {nutrition ? (
            <>
              <Row
                Icon={Flame}
                label={t('diary.summary.calories')}
                value={`${nutrition.calories.toLocaleString(locale)} / ${nutrition.calorieGoal.toLocaleString(locale)}`}
                met={nutrition.caloriesMet}
                to="/nutrition"
              />
              <Row
                Icon={Droplets}
                label={t('diary.summary.water')}
                value={`${nutrition.water}/${nutrition.waterGoal}`}
                met={nutrition.waterMet}
                to="/nutrition"
              />
              <Row
                Icon={Footprints}
                label={t('diary.summary.steps')}
                value={nutrition.steps.toLocaleString(locale)}
                met={nutrition.stepsMet}
                to="/nutrition"
              />
              {nutrition.weightKg !== null ? (
                <Row
                  Icon={Scale}
                  label={t('diary.summary.weight')}
                  value={t('diary.summary.kg', { value: nutrition.weightKg.toLocaleString(locale) })}
                  to="/nutrition"
                />
              ) : null}
            </>
          ) : null}
        </ul>
      )}
    </section>
  );
}
