import { ApiError } from '@/api/client';
import { useAuth } from '@/features/auth/useAuth';
import { accountPlan, PAID_TRIAL_DAYS, usePlanUsage } from '@/features/billing/planLimit';

/** Opens the trial offer (the dialog listens in the dashboard layout). */
export const TRIAL_OFFER_EVENT = 'mindkeep:trial-offer';

export type TrialOfferReason = 'limit' | 'manual';

export function openTrialOffer(reason: TrialOfferReason = 'manual'): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<TrialOfferReason>(TRIAL_OFFER_EVENT, { detail: reason }));
}

const LIMIT_SHOWN_KEY = 'mk.trialOffer.limitShownAt';
const LIMIT_COUNT_KEY = 'mk.trialOffer.limitShownCount';
const LIMIT_PAUSE_MS = 7 * 24 * 60 * 60 * 1000;
/** After this many automatic showings the dialog only opens when the person asks for it. */
const LIMIT_MAX_SHOWS = 2;

/**
 * A Free limit was hit: offer the trial at that moment, but quietly — at most once a week and
 * twice in all. Without storage (private mode) it is not shown on its own at all.
 */
export function offerTrialOnPlanLimit(error: unknown): void {
  if (!(error instanceof ApiError) || error.code !== 'PLAN_LIMIT') return;
  try {
    const last = Number(window.localStorage.getItem(LIMIT_SHOWN_KEY) ?? 0);
    const count = Number(window.localStorage.getItem(LIMIT_COUNT_KEY) ?? 0);
    if (count >= LIMIT_MAX_SHOWS || Date.now() - last < LIMIT_PAUSE_MS) return;
    window.localStorage.setItem(LIMIT_SHOWN_KEY, String(Date.now()));
    window.localStorage.setItem(LIMIT_COUNT_KEY, String(count + 1));
  } catch {
    return;
  }
  openTrialOffer('limit');
}

const CARD_HIDDEN_KEY = 'mk.trialOffer.cardHiddenAt';
const CARD_PAUSE_MS = 30 * 24 * 60 * 60 * 1000;

/** The sidebar card was closed less than 30 days ago. */
export function trialCardHidden(): boolean {
  try {
    return Date.now() - Number(window.localStorage.getItem(CARD_HIDDEN_KEY) ?? 0) < CARD_PAUSE_MS;
  } catch {
    return false;
  }
}

export function hideTrialCard(): void {
  try {
    window.localStorage.setItem(CARD_HIDDEN_KEY, String(Date.now()));
  } catch {
    // Nothing to remember it in; the card closes for this page view only.
  }
}

/** The signed-in Free account can start the website trial (first subscription, not from a store). */
export function useTrialOffer(): { eligible: boolean; days: number } {
  const { isAuthenticated, user } = useAuth();
  const free = isAuthenticated && accountPlan(user) === 'FREE';
  const statusQuery = usePlanUsage();
  const status = free ? statusQuery.data : undefined;
  const store = status?.planSource === 'app_store' || status?.planSource === 'play_store';
  return {
    eligible: Boolean(free && status?.configured && status.trialEligible && !store),
    days: status?.trialDays ?? PAID_TRIAL_DAYS,
  };
}
