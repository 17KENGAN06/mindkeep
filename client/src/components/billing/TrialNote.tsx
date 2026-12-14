import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/useAuth';
import { accountPlan, PAID_TRIAL_DAYS } from '@/features/billing/planLimit';

/**
 * The paid trial: yearly Plus and Pro start with free days for new subscribers (Stripe checks
 * that it is the first subscription; a card is taken up front). Paid accounts: nothing.
 */
export function TrialNote({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const { user, isAuthenticated } = useAuth();
  if (isAuthenticated && accountPlan(user) !== 'FREE') return null;

  return (
    <p
      className={`inline-flex items-start gap-2 rounded-2xl bg-brand-50/70 px-3.5 py-2.5 text-sm leading-relaxed text-ink ring-1 ring-brand-500/30 ${className}`}
    >
      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" aria-hidden />
      <span>{t('trial.note', { days: PAID_TRIAL_DAYS })}</span>
    </p>
  );
}

