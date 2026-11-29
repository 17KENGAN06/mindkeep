import { ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/useAuth';
import { accountPlan, trialDaysLeft } from '@/features/billing/planLimit';
import { useLocalePath } from '@/seo/useLocalePath';

function formatDate(iso: string, lang: string): string {
  return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long' }).format(new Date(iso));
}

/**
 * The 14-day free Plus trial. Signed out or on a fresh account: the offer. During the trial:
 * the end date. Paid accounts and finished trials: nothing.
 */
export function TrialNote({ className = '' }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const { user, isAuthenticated } = useAuth();
  if (isAuthenticated && accountPlan(user) !== 'FREE') return null;
  const running = trialDaysLeft(user) > 0 && user?.trialEndsAt;
  if (isAuthenticated && !running) return null;

  return (
    <p
      className={`inline-flex items-start gap-2 rounded-2xl bg-brand-50/70 px-3.5 py-2.5 text-sm leading-relaxed text-ink ring-1 ring-brand-500/30 ${className}`}
    >
      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" aria-hidden />
      <span>{running ? t('trial.until', { date: formatDate(user.trialEndsAt!, i18n.language) }) : t('trial.note')}</span>
    </p>
  );
}

/** Slim banner at the top of the app while the trial runs. */
export function TrialBanner() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { localize } = useLocalePath();
  if (accountPlan(user) !== 'FREE' || trialDaysLeft(user) <= 0 || !user?.trialEndsAt) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-brand-50/70 px-4 py-2.5 text-sm text-ink ring-1 ring-brand-500/30">
      <span className="inline-flex items-center gap-2">
        <Sparkles className="h-4 w-4 shrink-0 text-brand-500" aria-hidden />
        {t('trial.until', { date: formatDate(user.trialEndsAt, i18n.language) })}
      </span>
      <Link to={localize('/plans')} className="inline-flex items-center gap-1 font-semibold text-brand-600 no-underline hover:text-brand-500">
        {t('trial.keep')}
        <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </div>
  );
}
