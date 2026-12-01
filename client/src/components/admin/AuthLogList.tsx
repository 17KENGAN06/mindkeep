import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminAuditAction, AdminAuditEvent } from '@/api/admin';
import { EmptyState } from '@/components/ui/EmptyState';
import type { AppLanguage } from '@/i18n';
import { formatDate } from '@/utils/date';

const FAILED: ReadonlySet<AdminAuditAction> = new Set([
  'LOGIN_FAILURE',
  'REGISTER_FAILED',
  'GOOGLE_LOGIN_FAILED',
  'APPLE_LOGIN_FAILED',
]);
/** A step that should be followed by another one (code typed in, email confirmed, Google back). */
const HALFWAY: ReadonlySet<AdminAuditAction> = new Set([
  'LOGIN_CODE_SENT',
  'REGISTER_STARTED',
  'GOOGLE_STARTED',
]);

function toneClass(action: AdminAuditAction): string {
  if (FAILED.has(action)) return 'bg-red-500';
  if (HALFWAY.has(action)) return 'bg-amber-500';
  return 'bg-emerald-500';
}

/** Sign-in log in the admin panel: who, what happened, why it failed, from which app, when. */
export function AuthLogList({ events }: { events: AdminAuditEvent[] }) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const [problemsOnly, setProblemsOnly] = useState(false);

  const shown = problemsOnly ? events.filter((event) => FAILED.has(event.action)) : events;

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

  return (
    <>
      <div className="flex gap-2 border-b border-line px-4 py-2">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            onClick={() => setProblemsOnly(value)}
            aria-pressed={problemsOnly === value}
            className={`rounded-full border px-3 py-1 text-xs transition-colors ${
              problemsOnly === value
                ? 'border-ink bg-ink text-panel'
                : 'border-line text-muted hover:text-ink'
            }`}
          >
            {value ? t('admin.auditFilterProblems') : t('admin.auditFilterAll')}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="p-4">
          <EmptyState title={t('admin.auditEmpty')} />
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {shown.map((event) => {
            const details = [
              reasonLabel(event.reason),
              clientLabel(event.client),
              event.emailDomain ? `@${event.emailDomain}` : null,
            ].filter(Boolean);
            return (
              <li key={event.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 gap-3">
                  <span
                    aria-hidden
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${toneClass(event.action)}`}
                  />
                  <div className="min-w-0">
                    <p className="text-sm text-ink">
                      <span className="font-medium">
                        {event.actor?.name ?? t('admin.auditAnonymous')}
                      </span>
                      {event.actor?.email ? (
                        <span className="text-muted"> ({event.actor.email})</span>
                      ) : null}
                      <span className="text-muted"> · {t(`admin.auditActions.${event.action}`)}</span>
                    </p>
                    {details.length > 0 ? (
                      <p
                        className={`mt-0.5 text-xs ${FAILED.has(event.action) ? 'text-red-500' : 'text-muted'}`}
                      >
                        {details.join(' · ')}
                      </p>
                    ) : null}
                  </div>
                </div>
                <p className="shrink-0 text-right text-xs text-muted">
                  {formatDate(event.createdAt, language)}
                  <br />
                  {time(event.createdAt)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
