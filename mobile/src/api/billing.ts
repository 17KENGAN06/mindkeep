import { apiClient } from './client';
import type { User } from '../types/auth';

export type BillingUsageItem = {
  used: number;
  limit: number | null;
};

export type BillingStatus = {
  configured: boolean;
  plan: 'FREE' | 'PLUS' | 'PRO';
  plusConfigured: boolean;
  planInterval: 'MONTH' | 'YEAR' | null;
  planExpiresAt: string | null;
  cancelAtPeriodEnd: boolean;
  /** Where the paid plan comes from: web (Stripe) or an app store. Older APIs omit it. */
  planSource?: 'stripe' | 'app_store' | 'play_store' | null;
  /** Scheduled Plus↔Pro switch at the end of the paid period (older servers omit it). */
  pendingPlan?: 'PLUS' | 'PRO' | null;
  pendingChangeAt?: string | null;
  hasStripeCustomer: boolean;
  subscribed: boolean;
  betaTester: boolean;
  /** Free Plus trial (caps lifted, scan stays Pro). Older APIs omit it. */
  trialActive?: boolean;
  trialEndsAt?: string | null;
  usage: {
    materials: BillingUsageItem;
    reviewCategories: BillingUsageItem;
    habits: BillingUsageItem;
    notes: BillingUsageItem;
    tasks: BillingUsageItem;
    financeOperations: BillingUsageItem;
    financeCategories: BillingUsageItem;
    sessions: BillingUsageItem;
    meals: BillingUsageItem;
  };
};

export const billingApi = {
  status: () => apiClient.get<BillingStatus>('/api/billing/status'),
  checkout: (interval: 'month' | 'year', plan: 'plus' | 'pro' = 'pro') =>
    apiClient.post<{ url: string }>('/api/billing/checkout', { interval, plan }),
  portal: () => apiClient.post<{ url: string }>('/api/billing/portal'),
  sync: (sessionId: string) => apiClient.post<{ user: User }>('/api/billing/sync', { sessionId }),
  cancel: () => apiClient.post<{ ok: true }>('/api/billing/cancel'),
  resume: () => apiClient.post<{ ok: true }>('/api/billing/resume'),
  /** After an App Store purchase or restore: the server re-reads the subscription from RevenueCat. */
  storeSync: () => apiClient.post<{ user: User }>('/api/billing/store/sync'),
};
