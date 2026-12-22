import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, Plus } from 'lucide-react';
import { ApiError } from '@/api/client';
import { ReminderCard } from '@/components/reminders/ReminderCard';
import { ReviewTabs } from '@/components/reminders/ReviewTabs';
import { ReviewTrail } from '@/components/reminders/ReviewTrail';
import { stepsFromReview } from '@/components/reminders/reviewTrailSteps';
import { Button } from '@/components/ui/Button';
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
import { formatDate, formatDayMonth } from '@/utils/date';

const UPCOMING_PREVIEW = 3;

/** One review in a list: its day, the title and where the material is on its path. */
function ReviewRow({ reminder, day }: { reminder: Reminder; day?: string }) {
  const { t } = useTranslation();
  return (
    <>
      {day ? (
        <span className="w-16 shrink-0 text-xs font-semibold text-muted sm:w-20">{day}</span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink">
          {reminder.material.title}
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted">
          {reminder.material.category?.name ?? t('materials.fields.noCategory')}
        </span>
      </span>
      <ReviewTrail
        steps={stepsFromReview(
          reminder.sequenceNumber,
          reminder.status === 'OVERDUE' || reminder.daysOverdue > 0,
        )}
      />
    </>
  );
}

const ROW =
  'flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left no-underline transition hover:bg-brand-500/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-inset sm:px-5';

/** Upcoming reviews as rows; the first few, the rest on demand. */
function UpcomingList({ reminders }: { reminders: Reminder[] }) {
  const { t, i18n } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const shown = expanded ? reminders : reminders.slice(0, UPCOMING_PREVIEW);
  return (
    <section className="space-y-3">
      <ListTitle count={reminders.length}>{t('review.upcoming')}</ListTitle>
      <ul className="dash-card divide-y divide-line overflow-hidden rounded-3xl bg-panel shadow-sm ring-1 ring-line">
        {shown.map((reminder) => (
          <li key={reminder.id}>
            <Link to={`/materials/${reminder.material.id}`} className={ROW}>
              <ReviewRow reminder={reminder} day={formatDayMonth(reminder.scheduledAt, language)} />
            </Link>
          </li>
        ))}
      </ul>
      {reminders.length > UPCOMING_PREVIEW ? (
        <button
          type="button"
          className="min-h-10 text-sm font-semibold text-brand-500 hover:text-brand-400"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? t('review.showLess') : t('review.showAll', { count: reminders.length })}
        </button>
      ) : null}
    </section>
  );
}

function ListTitle({ children, count }: { children: ReactNode; count: number }) {
  return (
    <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
      {children}
      <span className="rounded-full bg-brand-500/10 px-2 py-0.5 text-xs font-semibold text-muted tabular-nums">
        {count}
      </span>
    </h2>
  );
}

export function ReviewPage() {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const overdueQuery = useOverdueReminders();
  const todayQuery = useTodayReminders();
  const upcomingQuery = useUpcomingReminders();
  const completeReminder = useCompleteReminder();
  const skipReminder = useSkipReminder();

  const [pendingId, setPendingId] = useState<string | null>(null);
  const [action, setAction] = useState<'complete' | 'skip' | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  /** Picked from the queue; otherwise the first due review is in focus. */
  const [focusId, setFocusId] = useState<string | null>(null);
  /** Resolved in this visit: they leave the list at once and fill the progress line. */
  const [resolved, setResolved] = useState<string[]>([]);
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
      setResolved((all) => [...all, id]);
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
      setResolved((all) => [...all, id]);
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
  const dueNow = [...(overdueQuery.data ?? []), ...(todayQuery.data ?? [])].filter(
    (reminder) => !resolved.includes(reminder.id),
  );
  const upcoming = upcomingQuery.data ?? [];
  const current = dueNow.find((reminder) => reminder.id === focusId) ?? dueNow[0];
  const queue = dueNow.filter((reminder) => reminder !== current);
  const total = resolved.length + dueNow.length;
  const nothingAtAll = total === 0 && upcoming.length === 0;

  return (
    <div className="space-y-6">
      <div data-tour-id="review-tabs" className="min-w-0">
        <ReviewTabs />
      </div>
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold text-ink">{t('review.title')}</h1>
        <Link to="/materials/new" data-tour-id="review-add">
          <Button variant={current ? 'secondary' : 'primary'} className="gap-2">
            <Plus className="h-4 w-4" aria-hidden />
            {t('materials.create')}
          </Button>
        </Link>
      </section>

      <ErrorMessage message={errorMessage ?? undefined} />

      <div data-tour-id="review-list" className="min-w-0 space-y-6">
        {current ? (
          <>
            <section className="space-y-3">
              <div className="flex items-center gap-4">
                <h2 className="sr-only">{t('review.dueNow')}</h2>
                <div
                  className="flex min-w-0 flex-1 gap-1"
                  role="img"
                  aria-label={`${resolved.length} / ${total}`}
                >
                  {total <= 20 ? (
                    Array.from({ length: total }, (_, index) => (
                      <span
                        key={index}
                        className={`h-1 flex-1 rounded-full transition-colors duration-500 ${
                          index < resolved.length ? 'bg-brand-500' : 'bg-brand-500/15'
                        }`}
                      />
                    ))
                  ) : (
                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-brand-500/15">
                      <span
                        className="block h-full rounded-full bg-brand-500 transition-[width] duration-500"
                        style={{ width: `${(resolved.length / total) * 100}%` }}
                      />
                    </span>
                  )}
                </div>
                <span className="shrink-0 text-sm font-semibold text-muted tabular-nums">
                  {resolved.length} / {total}
                </span>
              </div>
              <ReminderCard
                key={current.id}
                reminder={current}
                isCompleting={
                  completeReminder.isPending && pendingId === current.id && action === 'complete'
                }
                isSkipping={skipReminder.isPending && pendingId === current.id && action === 'skip'}
                actionsDisabled={completeReminder.isPending || skipReminder.isPending}
                onComplete={(id) => void handleComplete(id)}
                onSkip={(id) => void handleSkip(id)}
              />
              {successMessage ? <DoneNote>{successMessage}</DoneNote> : null}
            </section>

            {queue.length > 0 ? (
              <section className="space-y-3">
                <ListTitle count={queue.length}>{t('review.queue')}</ListTitle>
                <ul className="dash-card divide-y divide-line overflow-hidden rounded-3xl bg-panel shadow-sm ring-1 ring-line">
                  {queue.map((reminder) => (
                    <li key={reminder.id}>
                      <button
                        type="button"
                        className={ROW}
                        disabled={completeReminder.isPending || skipReminder.isPending}
                        onClick={() => setFocusId(reminder.id)}
                      >
                        <ReviewRow reminder={reminder} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        ) : (
          <section className="dash-card relative overflow-hidden rounded-3xl bg-panel px-5 py-10 text-center shadow-sm ring-1 ring-line sm:py-14">
            <div
              aria-hidden
              className="pointer-events-none absolute -top-32 left-1/2 h-64 w-[36rem] max-w-full -translate-x-1/2 rounded-full bg-brand-500/15 blur-3xl"
            />
            <div className="relative mx-auto max-w-lg">
              {nothingAtAll ? (
                <div className="mx-auto max-w-sm">
                  <ReviewTrail size="lg" steps={stepsFromReview(1)} />
                </div>
              ) : (
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-500 text-on-brand">
                  <Check className="h-8 w-8" strokeWidth={2.5} aria-hidden />
                </span>
              )}
              <h2 className="mt-6 text-2xl font-semibold tracking-tight text-ink">
                {t(nothingAtAll ? 'review.howTitle' : 'review.allDoneTitle')}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {t(nothingAtAll ? 'review.howBody' : 'review.allDoneBody')}
              </p>
              {upcoming[0] ? (
                <p className="mt-5 inline-flex flex-wrap justify-center gap-x-1.5 rounded-full px-4 py-2 text-sm text-muted ring-1 ring-line">
                  {t('materials.nextReview')}:{' '}
                  <span className="font-semibold text-ink">
                    {formatDate(upcoming[0].scheduledAt, language)}
                  </span>
                </p>
              ) : null}
            </div>
          </section>
        )}
      </div>

      {upcoming.length > 0 ? <UpcomingList reminders={upcoming} /> : null}
    </div>
  );
}

function DoneNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 px-1 text-sm text-muted" role="status">
      <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" aria-hidden />
      {children}
    </p>
  );
}
