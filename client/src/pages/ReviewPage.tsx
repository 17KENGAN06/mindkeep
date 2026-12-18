import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { ApiError } from '@/api/client';
import { ReminderCard } from '@/components/reminders/ReminderCard';
import { ReviewTabs } from '@/components/reminders/ReviewTabs';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Loader } from '@/components/ui/Loader';
import {
  useCompleteReminder,
  useOverdueReminders,
  useSkipReminder,
  useTodayReminders,
  useUpcomingReminders,
} from '@/features/reminders/useReminders';
import type { AppLanguage } from '@/i18n';
import type { Reminder } from '@/types/reminder';
import { formatDate } from '@/utils/date';

const UPCOMING_PREVIEW = 3;

/** Upcoming reviews as one-line rows; the first few, the rest on demand. */
function UpcomingList({ reminders }: { reminders: Reminder[] }) {
  const { t, i18n } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const shown = expanded ? reminders : reminders.slice(0, UPCOMING_PREVIEW);
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-ink">
        {t('review.upcoming')} <span className="text-sm font-normal text-muted">({reminders.length})</span>
      </h2>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-panel ring-1 ring-line">
        {shown.map((reminder) => (
          <li key={reminder.id}>
            <Link
              to={`/materials/${reminder.material.id}`}
              className="flex items-center justify-between gap-3 px-4 py-3 text-sm no-underline hover:bg-brand-50/40"
            >
              <span className="min-w-0 truncate font-semibold text-ink">{reminder.material.title}</span>
              <span className="shrink-0 text-muted">{formatDate(reminder.scheduledAt, language)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {reminders.length > UPCOMING_PREVIEW ? (
        <button
          type="button"
          className="text-sm font-semibold text-brand-500 hover:text-brand-400"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? t('review.showLess') : t('review.showAll', { count: reminders.length })}
        </button>
      ) : null}
    </section>
  );
}

export function ReviewPage() {
  const { t } = useTranslation();
  const overdueQuery = useOverdueReminders();
  const todayQuery = useTodayReminders();
  const upcomingQuery = useUpcomingReminders();
  const completeReminder = useCompleteReminder();
  const skipReminder = useSkipReminder();

  const [pendingId, setPendingId] = useState<string | null>(null);
  const [action, setAction] = useState<'complete' | 'skip' | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isLoading = overdueQuery.isLoading || todayQuery.isLoading || upcomingQuery.isLoading;
  const isError = overdueQuery.isError || todayQuery.isError || upcomingQuery.isError;

  const handleComplete = async (id: string) => {
    setPendingId(id);
    setAction('complete');
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await completeReminder.mutateAsync(id);
      setSuccessMessage(t('review.successCompleted'));
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError && error.code === 'REMINDER_NOT_DUE'
          ? t('review.notDue')
          : t('auth.errors.generic'),
      );
    } finally {
      setPendingId(null);
      setAction(null);
    }
  };

  const handleSkip = async (id: string) => {
    setPendingId(id);
    setAction('skip');
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await skipReminder.mutateAsync(id);
      setSuccessMessage(t('review.successSkipped'));
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError && error.code === 'REMINDER_NOT_DUE'
          ? t('review.notDue')
          : t('auth.errors.generic'),
      );
    } finally {
      setPendingId(null);
      setAction(null);
    }
  };

  if (isLoading) return <Loader />;
  if (isError) return <ErrorMessage message={t('auth.errors.generic')} />;

  // Overdue first, then today: one list of what to review now.
  const dueNow = [...(overdueQuery.data ?? []), ...(todayQuery.data ?? [])];
  const upcoming = upcomingQuery.data ?? [];
  const nothingAtAll = dueNow.length === 0 && upcoming.length === 0;

  return (
    <div className="space-y-6">
      <div data-tour-id="review-tabs" className="min-w-0">
        <ReviewTabs />
      </div>
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold text-ink">{t('review.title')}</h1>
        <Link to="/materials/new" data-tour-id="review-add">
          <Button className="gap-2">
            <Plus className="h-4 w-4" aria-hidden />
            {t('materials.create')}
          </Button>
        </Link>
      </section>

      {successMessage ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {successMessage}
        </div>
      ) : null}
      <ErrorMessage message={errorMessage ?? undefined} />

      <div data-tour-id="review-list" className="min-w-0">
      {nothingAtAll ? (
        <EmptyState title={t('review.howTitle')} description={t('review.howBody')} />
      ) : (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">
            {t('review.dueNow')} <span className="text-sm font-normal text-muted">({dueNow.length})</span>
          </h2>
          {dueNow.length === 0 ? (
            <EmptyState title={t('review.allDoneTitle')} description={t('review.allDoneBody')} />
          ) : (
            <div className="space-y-3">
              {dueNow.map((reminder) => (
                <ReminderCard
                  key={reminder.id}
                  reminder={reminder}
                  isCompleting={completeReminder.isPending && pendingId === reminder.id && action === 'complete'}
                  isSkipping={skipReminder.isPending && pendingId === reminder.id && action === 'skip'}
                  actionsDisabled={completeReminder.isPending || skipReminder.isPending}
                  onComplete={(id) => void handleComplete(id)}
                  onSkip={(id) => void handleSkip(id)}
                />
              ))}
            </div>
          )}
        </section>
      )}
      </div>

      {upcoming.length > 0 ? <UpcomingList reminders={upcoming} /> : null}
    </div>
  );
}
