import { BookOpen, Check, ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ReviewTrail } from '@/components/reminders/ReviewTrail';
import { formatDays, stepsFromReview } from '@/components/reminders/reviewTrailSteps';
import { Button } from '@/components/ui/Button';
import { FormattedText } from '@/components/ui/FormattedText';
import { SourceLink } from '@/components/ui/SourceLink';
import type { AppLanguage } from '@/i18n';
import type { Reminder } from '@/types/reminder';

type ReminderCardProps = {
  reminder: Reminder;
  isCompleting?: boolean;
  isSkipping?: boolean;
  actionsDisabled?: boolean;
  onComplete: (id: string) => void;
  onSkip: (id: string) => void;
};

/** The review in focus: one material, large, with its path and the two answers. */
export function ReminderCard({
  reminder,
  isCompleting = false,
  isSkipping = false,
  actionsDisabled = false,
  onComplete,
  onSkip,
}: ReminderCardProps) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const { material } = reminder;
  const overdue = reminder.status === 'OVERDUE' || reminder.daysOverdue > 0;

  return (
    <article className="dash-card relative animate-[rise-in_360ms_ease-out] overflow-hidden rounded-3xl bg-panel p-5 shadow-sm ring-1 ring-line sm:p-8">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 h-64 w-[36rem] max-w-full -translate-x-1/2 rounded-full bg-brand-500/15 blur-3xl"
      />
      <div className="relative">
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold">
          <span className="rounded-full px-3 py-1 text-muted ring-1 ring-line">
            {material.category?.name ?? t('materials.fields.noCategory')}
          </span>
          {overdue ? (
            <span className="rounded-full bg-red-500/10 px-3 py-1 text-red-500">
              {t('materials.reminderStatus.OVERDUE')}
              {reminder.daysOverdue > 0 ? ` · ${formatDays(reminder.daysOverdue, language)}` : ''}
            </span>
          ) : null}
        </div>

        <h3 className="mx-auto mt-5 max-w-2xl text-center text-2xl leading-tight font-semibold tracking-tight text-balance break-words sm:text-3xl">
          <Link
            to={`/materials/${material.id}`}
            className="text-ink no-underline transition hover:text-brand-500"
          >
            {material.title}
          </Link>
        </h3>

        <div className="mx-auto mt-7 max-w-md">
          <ReviewTrail size="lg" steps={stepsFromReview(reminder.sequenceNumber, overdue)} />
        </div>

        {material.content?.trim() || material.sourceUrl ? (
          <div className="mx-auto mt-7 max-w-2xl space-y-2">
            {material.content?.trim() ? (
              <details className="group rounded-2xl bg-surface ring-1 ring-line">
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 text-sm font-semibold text-ink transition hover:bg-brand-500/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 [&::-webkit-details-marker]:hidden">
                  <BookOpen className="h-4 w-4 shrink-0 text-brand-500" aria-hidden />
                  <span className="flex-1">{t('materials.fields.content')}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-muted transition group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <div className="border-t border-line px-4 py-4">
                  <FormattedText text={material.content} />
                </div>
              </details>
            ) : null}
            {material.sourceUrl ? (
              <SourceLink href={material.sourceUrl} actionLabel={t('materials.openSource')} />
            ) : null}
          </div>
        ) : null}

        <div className="mx-auto mt-7 flex max-w-md flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-center">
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
          <Button
            type="button"
            className="min-h-12 sm:min-w-56"
            isLoading={isCompleting}
            loadingText={t('review.processing')}
            disabled={actionsDisabled}
            onClick={() => onComplete(reminder.id)}
          >
            <Check className="h-4 w-4" aria-hidden />
            {t('review.completed')}
          </Button>
        </div>
      </div>
    </article>
  );
}
