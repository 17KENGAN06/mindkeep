import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, NotebookPen } from 'lucide-react';
import { userHasModule } from '@/config/appModules';
import { useAuth } from '@/features/auth/useAuth';
import { hoursLabel } from '@/features/diary/format';
import { applyPlanAdvice, buildPlanAdvice, type PlanAdvice } from '@/features/diary/planAdvice';
import { useDiaryInsights } from '@/features/diary/useDiary';
import type { AppLanguage } from '@/i18n';
import type { AiSetupTask } from '@/types/aiSetup';
import { weekdayLong, weekdayShort } from '@/utils/date';

/** "Tuesday" for 1–7 (2024-01-01 is a Monday), first letter up. */
function dayName(weekday: number, language: AppLanguage): string {
  const name = weekdayLong(`2024-01-0${weekday}`, language);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * Advice from the user's own diary under an AI plan. Only a suggestion: "Apply" moves the listed
 * tasks to other weekdays in the draft (nothing is saved until the plan is approved); "Keep as is"
 * hides it. Shows nothing without the diary or before it has enough check-ins.
 */
export function PlanAdviceList({
  tasks,
  onTasksChange,
}: {
  tasks: AiSetupTask[];
  onTasksChange: (tasks: AiSetupTask[]) => void;
}) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const { user } = useAuth();
  const diaryOn = userHasModule(user, 'notes');
  const { data } = useDiaryInsights(diaryOn);
  const [hidden, setHidden] = useState<string[]>([]);

  if (!diaryOn || !data) return null;
  const advice = buildPlanAdvice(tasks, data.patterns, data.normMinutes).filter((item) => !hidden.includes(item.id));
  if (advice.length === 0) return null;

  const text = (item: PlanAdvice) =>
    item.kind === 'lowEnergy'
      ? t('diary.advice.lowEnergy', {
          day: dayName(item.weekday, language),
          energy: item.energy.toLocaleString(language),
          usual: item.usualEnergy.toLocaleString(language),
        })
      : t('diary.advice.fullDay', {
          day: dayName(item.weekday, language),
          time: hoursLabel(item.minutes, t),
          norm: hoursLabel(item.normMinutes, t),
        });

  return (
    <section className="space-y-2" aria-label={t('diary.advice.title')}>
      {advice.map((item) => (
        <div key={item.id} className="rounded-xl bg-brand-500/[0.07] p-3 text-sm text-ink ring-1 ring-brand-500/25">
          <div className="flex items-start gap-2">
            <NotebookPen className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-[0.6875rem] font-semibold uppercase tracking-wide text-brand-500">{t('diary.advice.title')}</p>
              <p className="mt-1">{text(item)}</p>
              <ul className="mt-2 space-y-1 text-xs text-muted">
                {item.moves.map((move) => (
                  <li key={move.index} className="flex flex-wrap items-center gap-1.5">
                    <span className="min-w-0 truncate text-ink">{move.title}</span>
                    <span className="inline-flex items-center gap-1 capitalize">
                      {weekdayShort(2024, 1, move.from, language)}
                      <ArrowRight className="h-3 w-3" aria-hidden />
                      {weekdayShort(2024, 1, move.to, language)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded-full bg-brand-500 px-3 py-1 text-xs font-semibold text-on-brand transition hover:opacity-90"
                  onClick={() => {
                    onTasksChange(applyPlanAdvice(tasks, item));
                    setHidden((ids) => [...ids, item.id]);
                  }}
                >
                  {t('diary.advice.apply')}
                </button>
                <button
                  type="button"
                  className="rounded-full bg-panel px-3 py-1 text-xs font-semibold text-ink ring-1 ring-line transition hover:ring-brand-400"
                  onClick={() => setHidden((ids) => [...ids, item.id])}
                >
                  {t('diary.advice.keep')}
                </button>
              </div>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}
