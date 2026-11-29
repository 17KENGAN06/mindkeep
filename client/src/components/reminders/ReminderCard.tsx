import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FormattedText } from '@/components/ui/FormattedText';
import { SourceLink } from '@/components/ui/SourceLink';
import type { Reminder } from '@/types/reminder';

type ReminderCardProps = {
  reminder: Reminder;
  isCompleting?: boolean;
  isSkipping?: boolean;
  canResolve?: boolean;
  actionsDisabled?: boolean;
  onComplete: (id: string) => void;
  onSkip: (id: string) => void;
};

export function ReminderCard({
  reminder,
  isCompleting = false,
  isSkipping = false,
  canResolve = true,
  actionsDisabled = false,
  onComplete,
  onSkip,
}: ReminderCardProps) {
  const { t } = useTranslation();
  const { material } = reminder;
  const overdue = reminder.status === 'OVERDUE' || reminder.daysOverdue > 0;
  return (
    <article className={`rounded-2xl bg-panel p-4 shadow-sm ring-1 sm:p-5 ${overdue ? 'ring-red-400/50' : 'ring-line'}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <Link to={`/materials/${material.id}`} className="text-base font-semibold text-ink no-underline hover:text-brand-500">
            {material.title}
          </Link>
          <p className="mt-1 text-sm text-muted">
            {material.category?.name ?? t('materials.fields.noCategory')} · #{reminder.sequenceNumber} ·{' '}
            {t(`materials.intervals.${reminder.intervalType}`)}
          </p>
        </div>
        {overdue ? <Badge tone="danger">{t('materials.reminderStatus.OVERDUE')}</Badge> : null}
      </div>

      {material.sourceUrl ? (
        <SourceLink href={material.sourceUrl} actionLabel={t('materials.openSource')} />
      ) : null}

      {material.content?.trim() ? (
        <details className="group mt-3 rounded-2xl bg-brand-50/30 px-4 py-3 ring-1 ring-line/70">
          <summary className="cursor-pointer text-sm font-semibold text-ink marker:text-brand-500">
            {t('materials.fields.content')}
          </summary>
          <div className="mt-3">
            <FormattedText text={material.content} />
          </div>
        </details>
      ) : null}

      {canResolve ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            isLoading={isCompleting}
            loadingText={t('review.processing')}
            disabled={actionsDisabled}
            onClick={() => onComplete(reminder.id)}
          >
            {t('review.completed')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            isLoading={isSkipping}
            loadingText={t('review.processing')}
            disabled={actionsDisabled}
            onClick={() => onSkip(reminder.id)}
          >
            {t('review.skip')}
          </Button>
        </div>
      ) : null}
    </article>
  );
}
