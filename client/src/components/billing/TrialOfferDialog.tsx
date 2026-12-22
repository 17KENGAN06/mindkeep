import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, Sparkles, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buttonClasses } from '@/components/ui/Button';
import {
  hideTrialCard,
  openTrialOffer,
  trialCardHidden,
  TRIAL_OFFER_EVENT,
  useTrialOffer,
  type TrialOfferReason,
} from '@/features/billing/trialOffer';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import { useLocalePath } from '@/seo/useLocalePath';

function asList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.trim() !== '') : [];
}

/**
 * The paid trial offer. Shown when a Free limit is hit or opened from the sidebar / Account.
 * Before the person starts, it says everything the stores and card networks ask for: how long it
 * is free, the price after it, that it renews by itself, that a card is needed and how to cancel.
 */
export function TrialOfferHost() {
  const { eligible, days } = useTrialOffer();
  const [reason, setReason] = useState<TrialOfferReason | null>(null);

  useEffect(() => {
    const onOffer = (event: Event) => setReason((event as CustomEvent<TrialOfferReason>).detail ?? 'manual');
    window.addEventListener(TRIAL_OFFER_EVENT, onOffer);
    return () => window.removeEventListener(TRIAL_OFFER_EVENT, onOffer);
  }, []);

  const open = reason !== null && eligible;
  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setReason(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;
  return <TrialOfferDialog reason={reason} days={days} onClose={() => setReason(null)} />;
}

export function TrialOfferDialog({
  reason,
  days,
  onClose,
}: {
  reason: TrialOfferReason;
  days: number;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { localize } = useLocalePath();
  const price = t('plans.plus.yearCharged');
  const perks = asList(t('trialOffer.perks', { returnObjects: true }));

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-end justify-center bg-ink/45 p-3 backdrop-blur-sm overscroll-none sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trial-offer-title"
        className="relative max-h-[calc(100dvh-1.5rem)] w-full max-w-[30rem] overflow-y-auto rounded-[1.75rem] border border-brand-500/35 bg-panel shadow-[0_30px_80px_-30px_rgba(53,111,88,0.75)] ring-1 ring-brand-500/10"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative overflow-hidden bg-gradient-to-br from-brand-500/30 via-brand-50/80 to-panel px-6 pt-6 pb-5">
          <div aria-hidden className="pointer-events-none absolute -top-16 -right-12 h-44 w-44 rounded-full bg-brand-500/30 blur-3xl" />
          <button
            type="button"
            onClick={onClose}
            aria-label={t('trialOffer.close')}
            className="absolute top-3.5 right-3.5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-panel/80 text-muted ring-1 ring-line transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
          <span className="relative inline-flex items-center gap-1.5 rounded-full bg-brand-500 px-3 py-1 text-[0.6875rem] font-bold tracking-[0.12em] text-on-brand uppercase">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            {t('trial.badge', { days })}
          </span>
          <h2 id="trial-offer-title" className="font-display relative mt-3 pr-8 text-2xl font-semibold tracking-tight text-ink sm:text-[1.7rem]">
            {reason === 'limit' ? t('trialOffer.titleLimit') : t('trialOffer.title', { days })}
          </h2>
          <p className="relative mt-2 text-sm leading-relaxed text-muted">{t('trialOffer.lead', { days })}</p>
        </div>

        <div className="space-y-5 px-6 py-5">
          {perks.length > 0 ? (
            <ul className="space-y-2">
              {perks.map((perk) => (
                <li key={perk} className="flex items-start gap-2.5 text-sm text-ink">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-500/15 text-brand-500">
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  {perk}
                </li>
              ))}
            </ul>
          ) : null}

          <ol className="relative space-y-4 rounded-2xl bg-brand-50/50 p-4 ring-1 ring-line">
            <span aria-hidden className="absolute top-7 bottom-7 left-[1.45rem] w-px bg-brand-500/30" />
            <li className="relative flex gap-3">
              <span className="z-[1] mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full bg-brand-500 ring-4 ring-brand-500/20" />
              <div>
                <p className="text-sm font-semibold text-ink">{t('trialOffer.today')}</p>
                <p className="text-xs leading-relaxed text-muted">{t('trialOffer.todayBody')}</p>
              </div>
            </li>
            <li className="relative flex gap-3">
              <span className="z-[1] mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full bg-panel ring-2 ring-brand-500/60" />
              <div>
                <p className="text-sm font-semibold text-ink">{t('trialOffer.cancel', { days })}</p>
                <p className="text-xs leading-relaxed text-muted">{t('trialOffer.cancelBody')}</p>
              </div>
            </li>
            <li className="relative flex gap-3">
              <span className="z-[1] mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full bg-panel ring-2 ring-line" />
              <div>
                <p className="text-sm font-semibold text-ink">{t('trialOffer.end', { days })}</p>
                <p className="text-xs leading-relaxed text-muted">{t('trialOffer.endBody', { price })}</p>
              </div>
            </li>
          </ol>

          <div className="space-y-2.5">
            <Link
              to={localize('/plans')}
              onClick={onClose}
              className={buttonClasses({ className: 'w-full gap-2 sm:w-full' })}
            >
              {t('trial.cta', { days })}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl py-2 text-sm font-semibold text-muted transition hover:text-ink"
            >
              {t('trialOffer.later')}
            </button>
          </div>

          <p className="text-[0.6875rem] leading-relaxed text-muted">
            {t('trialOffer.fine', { days, price })}{' '}
            <Link to={localize('/terms')} onClick={onClose} className="font-semibold text-brand-500 no-underline">
              {t('footer.terms')}
            </Link>
            {' · '}
            <Link to={localize('/refund')} onClick={onClose} className="font-semibold text-brand-500 no-underline">
              {t('footer.refund')}
            </Link>
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Small card above "Plans" in the sidebar while the account can start the trial; × hides it for 30 days. */
export function TrialSidebarCard() {
  const { t } = useTranslation();
  const { eligible, days } = useTrialOffer();
  const [hidden, setHidden] = useState(trialCardHidden);
  if (!eligible || hidden) return null;
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => openTrialOffer('manual')}
        className="group w-full overflow-hidden rounded-2xl bg-gradient-to-br from-brand-500/25 via-brand-50/70 to-panel p-3 pr-9 text-left ring-1 ring-brand-500/30 transition hover:ring-brand-500/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      >
        <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-bold tracking-[0.12em] text-brand-500 uppercase">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          {t('trial.badge', { days })}
        </span>
        <span className="mt-1 block text-sm font-semibold text-ink">{t('trialOffer.sidebarTitle')}</span>
        <span className="mt-0.5 flex items-center gap-1 text-xs text-muted group-hover:text-ink">
          {t('trialOffer.sidebarCta')}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </span>
      </button>
      <button
        type="button"
        aria-label={t('trialOffer.close')}
        onClick={() => {
          hideTrialCard();
          setHidden(true);
        }}
        className="absolute top-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-full text-muted transition hover:bg-panel hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      >
        <X className="h-3.5 w-3.5" aria-hidden />
      </button>
    </div>
  );
}

/** One line on the Account plan card for Free accounts that can start the trial. */
export function TrialAccountLine() {
  const { t } = useTranslation();
  const { eligible, days } = useTrialOffer();
  if (!eligible) return null;
  return (
    <button
      type="button"
      onClick={() => openTrialOffer('manual')}
      className="mt-3 inline-flex items-center gap-2 rounded-full bg-panel/90 px-3.5 py-1.5 text-sm font-semibold text-brand-600 ring-1 ring-brand-500/40 transition hover:ring-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
    >
      <Sparkles className="h-4 w-4" aria-hidden />
      {t('trialOffer.accountLine', { days })}
      <ArrowRight className="h-4 w-4" aria-hidden />
    </button>
  );
}
