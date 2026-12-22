import { useTranslation } from 'react-i18next';
import { BatteryLow, Check, Flame } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { hoursLabel } from '@/features/diary/format';
import { useLightenTomorrow } from '@/features/diary/useLightenTomorrow';
import type { AppLanguage } from '@/i18n';
import type { DiaryOverload } from '@/types/diary';
import { formatDayMonth } from '@/utils/date';

/**
 * The gentle overload signal: what was done in the heavy days, how energy moved, and an offer to
 * make tomorrow light (moves tasks only after a confirmation).
 */
export function OverloadCard({
  overload,
  today,
  compact = false,
}: {
  overload: DiaryOverload;
  today: string;
  compact?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const lighten = useLightenTomorrow(today, overload.normMinutes);
  const tired = overload.kind === 'tired';
  const Icon = tired ? BatteryLow : Flame;

  const facts = [
    t('diary.overload.done', {
      days: overload.streak,
      tasks: overload.tasksDone,
      time: hoursLabel(overload.minutes, t),
    }),
    overload.percentAbove !== null && overload.percentAbove > 0
      ? t('diary.overload.above', { percent: overload.percentAbove })
      : null,
    tired && overload.energyUsual !== null && overload.energyNow !== null
      ? t('diary.overload.energy', {
          from: overload.energyUsual.toLocaleString(language),
          to: overload.energyNow.toLocaleString(language),
        })
      : null,
  ].filter(Boolean);

  return (
    <section className="dash-card rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5">
      <div
        className={
          compact
            ? 'grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-3'
            : 'flex items-start gap-3'
        }
      >
        <span
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-brand-500`}
          aria-hidden
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className={compact ? 'contents' : 'min-w-0 flex-1'}>
          <div>
            <p className="font-semibold text-ink">
              {t(tired ? 'diary.overload.titleTired' : 'diary.overload.titleHeavy')}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {formatDayMonth(overload.from, language)} – {formatDayMonth(overload.to, language)}
            </p>
          </div>
          <ul
            className={`mt-2 space-y-0.5 text-sm text-ink/85 ${compact ? 'col-span-2 mt-3' : 'sm:text-[0.9375rem]'}`}
          >
            {facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
          <p className={`mt-2 text-sm text-muted ${compact ? 'col-span-2' : ''}`}>
            {t(tired ? 'diary.overload.adviceTired' : 'diary.overload.adviceHeavy')}
          </p>

          <div className={`mt-3 flex flex-wrap items-center gap-2 ${compact ? 'col-span-2' : ''}`}>
            {lighten.state === 'done' ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-500">
                <Check className="h-4 w-4" aria-hidden />
                {t('diary.overload.lightened')}
              </span>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void lighten.prepare()}
                isLoading={lighten.state === 'loading'}
              >
                {t('diary.overload.lightenTomorrow')}
              </Button>
            )}
            {lighten.state === 'nothing' ? (
              <span className="text-xs text-muted">{t('diary.overload.alreadyLight')}</span>
            ) : null}
            {lighten.state === 'error' ? (
              <span className="text-xs text-red-500" role="alert">
                {t('diary.overload.lightenError')}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(lighten.plan)}
        title={t('diary.overload.confirmTitle')}
        description={
          lighten.plan
            ? t('diary.overload.confirmText', {
                count: lighten.plan.move.length,
                time: hoursLabel(lighten.plan.minutes, t),
                tasks: lighten.plan.move.map((task) => task.title).join(', '),
                date: formatDayMonth(lighten.plan.target, language),
                left: hoursLabel(lighten.plan.leftMinutes, t),
              })
            : ''
        }
        confirmLabel={t('diary.overload.confirm')}
        cancelLabel={t('common.cancel')}
        isLoading={lighten.state === 'moving'}
        onConfirm={() => void lighten.apply()}
        onCancel={lighten.cancel}
      />
    </section>
  );
}
