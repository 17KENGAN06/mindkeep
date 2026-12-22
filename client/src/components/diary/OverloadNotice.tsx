import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Leaf, X } from 'lucide-react';
import { OverloadCard } from '@/components/diary/OverloadCard';
import { hoursLabel } from '@/features/diary/format';
import { useDiaryInsights } from '@/features/diary/useDiary';
import type { AppLanguage } from '@/i18n';
import type { DiaryTodayHint } from '@/types/diary';
import { weekdayLong } from '@/utils/date';

function hintText(hint: DiaryTodayHint, t: (key: string, options?: Record<string, unknown>) => string, language: AppLanguage) {
  if (hint.kind === 'afterHeavy') {
    return hint.normMinutes
      ? t('diary.hint.afterHeavyNorm', { time: hoursLabel(hint.minutes, t), norm: hoursLabel(hint.normMinutes, t) })
      : t('diary.hint.afterHeavy', { time: hoursLabel(hint.minutes, t) });
  }
  const day = weekdayLong(`2024-01-0${hint.weekday}`, language);
  if (hint.kind === 'lowEnergyDay') {
    return t('diary.hint.lowEnergyDay', {
      day,
      energy: hint.energy.toLocaleString(language),
      usual: hint.usualEnergy.toLocaleString(language),
    });
  }
  return t('diary.hint.goodDay', { day });
}

/**
 * The overload card when there is a signal; otherwise, with `hint`, one calm line for today from
 * the diary (it can be closed for the day). Nothing at all on ordinary days.
 */
export function OverloadNotice({ compact = false, hint = false }: { compact?: boolean; hint?: boolean }) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const { data } = useDiaryInsights();
  const storageKey = data ? `mk-diary-hint-${data.today}` : '';
  const [closed, setClosed] = useState(false);
  const isClosed = closed || (storageKey !== '' && window.localStorage.getItem(storageKey) === '1');

  if (data?.overload) return <OverloadCard overload={data.overload} today={data.today} compact={compact} />;
  if (!hint || !data?.todayHint || isClosed) return null;

  return (
    <div className="dash-card flex items-start gap-3 rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line">
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-brand-500" aria-hidden>
        <Leaf className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-wide text-brand-500">{t('diary.hint.title')}</p>
        <p className="mt-1 text-sm text-ink">{hintText(data.todayHint, t, language)}</p>
        <Link to="/diary/stats" className="mt-1.5 inline-block text-xs font-semibold text-muted no-underline hover:text-ink">
          {t('diary.hint.why')}
        </Link>
      </div>
      <button
        type="button"
        aria-label={t('diary.hint.close')}
        title={t('diary.hint.close')}
        className="shrink-0 rounded-full p-1.5 text-muted transition hover:bg-brand-500/10 hover:text-ink"
        onClick={() => {
          window.localStorage.setItem(storageKey, '1');
          setClosed(true);
        }}
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
