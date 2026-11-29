import { useQuery, type QueryClient } from '@tanstack/react-query';
import { ApiError } from '../../api/client';
import { billingApi, type BillingStatus } from '../../api/billing';
import { env } from '../../config/env';
import type { User } from '../../types/auth';
import { inAppPurchasesEnabled } from './purchases';

type Translate = (key: string) => string;

export type PlanLimitFeature =
  | 'materials'
  | 'reviewCategories'
  | 'habits'
  | 'notes'
  | 'tasks'
  | 'financeOperations'
  | 'financeCategories'
  | 'meals'
  | 'sessions';

function featureOf(error: ApiError): PlanLimitFeature | null {
  const details = error.details as { feature?: string } | undefined;
  const feature = details?.feature;
  const allowed: PlanLimitFeature[] = [
    'materials',
    'reviewCategories',
    'habits',
    'notes',
    'tasks',
    'financeOperations',
    'financeCategories',
    'meals',
    'sessions',
  ];
  return feature && allowed.includes(feature as PlanLimitFeature)
    ? (feature as PlanLimitFeature)
    : null;
}

export function planLimitMessage(error: unknown, t: Translate): string | null {
  if (!(error instanceof ApiError) || error.code !== 'PLAN_LIMIT') return null;
  const feature = featureOf(error);
  // Store builds without in-app purchases state the limit without pointing to a subscription
  // (see config/env.ts). With in-app purchases the plans are in Account, so say so.
  const prefix = env.storeBuild && !inAppPurchasesEnabled ? 'billing.store.' : 'billing.';
  if (feature) return t(`${prefix}limits.${feature}`);
  return t(`${prefix}limitReached`);
}

export function touchPlanUsage(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: ['billing'] });
}

export function usePlanUsage() {
  return useQuery({
    queryKey: ['billing', 'status'],
    queryFn: () => billingApi.status(),
    staleTime: 12_000,
  });
}

/** Photo scans and meal types: Pro only (admins and beta testers count as Pro), like the site. */
export function hasAutomation(user?: Pick<User, 'plan' | 'role' | 'betaTester'> | null): boolean {
  if (!user) return false;
  return user.plan === 'PRO' || user.role === 'ADMIN' || Boolean(user.betaTester);
}

/** Whole days left in the free Plus trial (0 when none, or when the account already pays). */
export function trialDaysLeft(
  user?: Pick<User, 'plan' | 'trialActive' | 'trialEndsAt'> | null,
  now: number = Date.now(),
): number {
  if (!user?.trialActive || !user.trialEndsAt || (user.plan && user.plan !== 'FREE')) return 0;
  const ms = new Date(user.trialEndsAt).getTime() - now;
  return ms > 0 ? Math.max(1, Math.ceil(ms / 86_400_000)) : 0;
}

export function isProAccount(user?: Pick<User, 'plan' | 'role' | 'betaTester'> | null): boolean {
  if (!user) return false;
  return user.plan === 'PRO' || user.plan === 'PLUS' || user.role === 'ADMIN' || Boolean(user.betaTester);
}
