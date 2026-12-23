import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminAuditEvent } from '@/api/admin';
import { Pager } from '@/components/admin/Pager';
import { EmptyState } from '@/components/ui/EmptyState';
import type { AppLanguage } from '@/i18n';
import { formatDate } from '@/utils/date';
import {
  groupAuthAttempts,
  type AttemptOutcome,
  type AuthAttempt,
  type AuthLogEntry,
} from './authAttempts';

type LogFilter = 'users' | 'test' | 'problems' | 'all';
const FILTERS: LogFilter[] = ['users', 'test', 'problems', 'all'];

const audienceOf = (entry: AuthLogEntry) =>
  entry.kind === 'attempt' ? entry.audience : entry.event.audience;
const isTest = (entry: AuthLogEntry) => {
  const audience = audienceOf(entry);
  return audience === 'review' || audience === 'team';
};

function matches(entry: AuthLogEntry, filter: LogFilter): boolean {
  switch (filter) {
    case 'users':
      return !isTest(entry);
    case 'test':
      return isTest(entry);
    // Attempts that did not end in a sign-in; other events (password changed…) are never problems.
    case 'problems':
      return entry.kind === 'attempt' && entry.outcome !== 'success';
    default:
      return true;
  }
}

const TONE: Record<AttemptOutcome, string> = {
  success: 'bg-emerald-500',
  failed: 'bg-red-500',
  unfinished: 'bg-amber-500',
};
const OUTCOME_TEXT: Record<AttemptOutcome, string> = {
  success: 'text-emerald-600',
  failed: 'text-red-500',
  unfinished: 'text-amber-600',
};

const PAGE_SIZE = 10;

const ROW =
  'px-4 py-3 md:grid md:grid-cols-[minmax(0,1fr)_14rem_8rem_10rem_6rem] md:items-start md:gap-4';

/** Sign-in log in the admin panel: one row per attempt — who, result and why, how, from which app, when. */
export function AuthLogList({ events }: { events: AdminAuditEvent[] }) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const [filter, setFilter] = useState<LogFilter>('users');
  const [open, setOpen] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  const entries = useMemo(() => groupAuthAttempts(events), [events]);
  const matching = entries.filter((entry) => matches(entry, filter));
  // A refreshed log can be shorter than before.
  const current = Math.min(page, Math.max(0, Math.ceil(matching.length / PAGE_SIZE) - 1));
  const shown = matching.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  const clientLabel = (client: string | null | undefined): string | null => {
    if (!client) return null;
    const ios = /^ios:(\d+)$/.exec(client);
    if (ios) return t('admin.auditClients.ios', { build: ios[1] });
    return t(`admin.auditClients.${client}`, { defaultValue: client });
  };

  const reasonLabel = (reason: string | null | undefined): string | null =>
    reason ? t(`admin.auditReasons.${reason}`, { defaultValue: reason }) : null;

  const time = (value: string) =>
    new Date(value).toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' });

  const outcomeLabel = (attempt: AuthAttempt) => {
    if (attempt.outcome === 'success') {
      return t(
        attempt.method === 'register'
          ? 'admin.auditOutcomes.registered'
          : 'admin.auditOutcomes.success',
      );
    }
    return t(`admin.auditOutcomes.${attempt.outcome}`);
  };

  /** Second line of an attempt: why it failed, what was left undone, earlier failed tries, notes. */
  const attemptDetails = (attempt: AuthAttempt): string[] => {
    const lines: (string | null)[] = [];
    if (attempt.outcome === 'failed') lines.push(reasonLabel(attempt.reason));
    if (attempt.outcome === 'unfinished') lines.push(t(`admin.auditUnfinished.${attempt.method}`));
    if (attempt.outcome === 'success' && attempt.failures > 0) {
      lines.push(
        t('admin.auditFailuresBefore', {
          n: attempt.failures,
          reason: reasonLabel(attempt.reason) ?? '',
        }),
      );
    } else if (attempt.outcome === 'failed' && attempt.failures > 1) {
      lines.push(t('admin.auditFailedTimes', { n: attempt.failures }));
    }
    lines.push(reasonLabel(attempt.note));
    return lines.filter((line): line is string => Boolean(line));
  };

  const who = (
    actor: AdminAuditEvent['actor'],
    emailDomain: string | null | undefined,
    test: boolean,
    audience?: string,
  ) => (
    <p className="truncate text-sm text-ink">
      <span className="font-medium">{actor?.name ?? t('admin.auditAnonymous')}</span>
      {actor?.email ? (
        <span className="text-muted"> ({actor.email})</span>
      ) : emailDomain ? (
        <span className="text-muted"> (…@{emailDomain})</span>
      ) : null}
      {test ? (
        <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-[0.625rem] font-semibold text-amber-600 uppercase">
          {t(`admin.audience.${audience}`)}
        </span>
      ) : null}
    </p>
  );

  const when = (value: string) => (
    <p className="mt-1 text-xs text-muted md:mt-0 md:text-right">
      {formatDate(value, language)}
      <span className="md:block"> {time(value)}</span>
    </p>
  );

  return (
    <>
      <div className="flex flex-wrap gap-2 border-b border-line px-4 py-2">
        {FILTERS.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setFilter(value);
              setPage(0);
            }}
            aria-pressed={filter === value}
            className={`rounded-full border px-3 py-1 text-xs transition-colors ${
              filter === value
                ? 'border-ink bg-ink text-panel'
                : 'border-line text-muted hover:text-ink'
            }`}
          >
            {t(`admin.auditFilters.${value}`)}
            <span className="ml-1.5 opacity-60">
              {entries.filter((entry) => matches(entry, value)).length}
            </span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="p-4">
          <EmptyState title={t('admin.auditEmpty')} />
        </div>
      ) : (
        <>
          <div
            className={`${ROW} hidden border-b border-line py-2 text-[0.6875rem] font-semibold tracking-wide text-muted uppercase md:grid`}
          >
            <span className="pl-5">{t('admin.auditColumns.who')}</span>
            <span>{t('admin.auditColumns.result')}</span>
            <span>{t('admin.auditColumns.method')}</span>
            <span>{t('admin.auditColumns.source')}</span>
            <span className="text-right">{t('admin.auditColumns.time')}</span>
          </div>
          <ul className="divide-y divide-line">
            {shown.map((entry) => {
              if (entry.kind === 'other') {
                const { event } = entry;
                return (
                  <li key={entry.id} className={ROW}>
                    <div className="flex min-w-0 gap-3">
                      <span
                        aria-hidden
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-slate-400"
                      />
                      {who(event.actor, null, isTest(entry), event.audience)}
                    </div>
                    <p className="pl-5 text-sm text-muted md:pl-0">
                      {t(`admin.auditActions.${event.action}`)}
                    </p>
                    <span className="hidden md:block" />
                    <p className="pl-5 text-xs text-muted md:pl-0 md:text-sm">
                      {clientLabel(event.client)}
                    </p>
                    <div className="pl-5 md:pl-0">{when(event.createdAt)}</div>
                  </li>
                );
              }
              const details = attemptDetails(entry);
              const expanded = open === entry.id;
              return (
                <li key={entry.id} className={ROW}>
                  <div className="flex min-w-0 gap-3">
                    <span
                      aria-hidden
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${TONE[entry.outcome]}`}
                    />
                    <div className="min-w-0">
                      {who(entry.actor, entry.emailDomain, isTest(entry), entry.audience)}
                      {entry.events.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => setOpen(expanded ? null : entry.id)}
                          aria-expanded={expanded}
                          className="mt-0.5 text-xs text-muted underline-offset-2 hover:text-ink hover:underline"
                        >
                          {t('admin.auditSteps', { n: entry.events.length })}
                        </button>
                      ) : null}
                      {expanded ? (
                        <ol className="mt-1 space-y-0.5 text-xs text-muted">
                          {entry.events.map((event) => (
                            <li key={event.id}>
                              {time(event.createdAt)} · {t(`admin.auditActions.${event.action}`)}
                              {event.reason ? ` · ${reasonLabel(event.reason)}` : ''}
                            </li>
                          ))}
                        </ol>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-1 pl-5 md:mt-0 md:pl-0">
                    <p className={`text-sm font-medium ${OUTCOME_TEXT[entry.outcome]}`}>
                      {outcomeLabel(entry)}
                    </p>
                    {details.map((line) => (
                      <p
                        key={line}
                        className={`text-xs ${entry.outcome === 'failed' ? 'text-red-500' : 'text-muted'}`}
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                  <p className="pl-5 text-xs text-muted md:pl-0 md:text-sm md:text-ink">
                    {t(`admin.auditMethods.${entry.method}`)}
                  </p>
                  <p className="pl-5 text-xs text-muted md:pl-0 md:text-sm md:text-ink">
                    {clientLabel(entry.client)}
                  </p>
                  <div className="pl-5 md:pl-0">{when(entry.endedAt)}</div>
                </li>
              );
            })}
          </ul>
          <Pager page={current} pageSize={PAGE_SIZE} total={matching.length} onChange={setPage} />
        </>
      )}
    </>
  );
}
