import { apiClient } from '@/api/client';

export type AdminActivityModuleId = 'review' | 'tasks' | 'habits' | 'nutrition' | 'finance' | 'notes';

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  timezone: string;
  role: 'USER' | 'ADMIN';
  betaTester: boolean;
  plan: 'FREE' | 'PRO';
  planInterval: 'MONTH' | 'YEAR' | null;
  planExpiresAt: string | null;
  cancelAtPeriodEnd: boolean;
  subscribed: boolean;
  createdAt: string;
  updatedAt: string;
  materialsCount: number;
  remindersCount: number;
  lastActivityAt?: string | null;
  modules?: AdminActivityModuleId[];
};

export type AdminUserActivity = {
  user: {
    id: string;
    name: string;
    email?: string;
    role: 'USER' | 'ADMIN';
    betaTester?: boolean;
    createdAt: string;
  };
  lastActivityAt: string | null;
  summary: {
    modulesUsed: number;
    modulesTotal: number;
    activeDays30: number;
    events7: number;
    events30: number;
  };
  timeline: Array<{ date: string; count: number }>;
  modules: Array<{
    id: AdminActivityModuleId;
    used: boolean;
    count: number;
    extra: Record<string, number>;
    firstAt: string | null;
    lastAt: string | null;
  }>;
  recent: Array<{
    at: string;
    module: AdminActivityModuleId;
    action: 'created' | 'completed' | 'logged' | 'checked';
  }>;
};

export type AdminOverview = {
  usersTotal: number;
  adminsTotal: number;
  materialsTotal: number;
  remindersTotal: number;
  subscribersTotal: number;
  betaTestersTotal: number;
};

export type AdminAuditAction =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILURE'
  | 'GOOGLE_LOGIN'
  | 'PASSWORD_CHANGED'
  | 'PASSWORD_RESET'
  | 'BETA_GRANTED'
  | 'BETA_REVOKED'
  | 'LOGIN_CODE_SENT'
  | 'REGISTER_STARTED'
  | 'REGISTER_COMPLETED'
  | 'REGISTER_FAILED'
  | 'GOOGLE_STARTED'
  | 'GOOGLE_LOGIN_FAILED'
  | 'APPLE_LOGIN'
  | 'APPLE_LOGIN_FAILED';

export type AdminAuditEvent = {
  id: string;
  action: AdminAuditAction;
  targetType: string | null;
  targetId: string | null;
  /** Why it failed (WRONG_PASSWORD…) or NEW_ACCOUNT; missing on older events. */
  reason?: string | null;
  /** ios:<build> | android | native | web | web-mobile */
  client?: string | null;
  emailDomain?: string | null;
  createdAt: string;
  actor: { id: string; name: string; email?: string } | null;
  /** review = store review account, team = admins and beta testers, user = real people. Older APIs omit it. */
  audience?: 'review' | 'team' | 'user';
};

export type AdminSubscriber = {
  id: string;
  name: string;
  email: string;
  /** Older APIs omit plan/source/test (they listed Stripe Pro only). */
  plan?: 'PLUS' | 'PRO';
  source?: 'stripe' | 'app_store' | 'play_store';
  /** Sandbox store purchase, the review account or the team: not real money. */
  test?: boolean;
  planInterval: 'MONTH' | 'YEAR' | null;
  planExpiresAt: string | null;
  cancelAtPeriodEnd: boolean;
  createdAt: string;
};

export type AdminBetaTester = {
  id: string;
  name: string;
  email: string;
  role: 'USER' | 'ADMIN';
  betaTester?: boolean;
  createdAt: string;
  updatedAt: string;
};

export const adminApi = {
  overview: () => apiClient.get<{ overview: AdminOverview }>('/api/admin/overview'),
  users: () => apiClient.get<{ users: AdminUser[] }>('/api/admin/users'),
  subscribers: () => apiClient.get<{ subscribers: AdminSubscriber[] }>('/api/admin/subscribers'),
  betaTesters: () => apiClient.get<{ testers: AdminBetaTester[] }>('/api/admin/beta-testers'),
  userActivity: (id: string) => apiClient.get<{ activity: AdminUserActivity }>(`/api/admin/users/${id}`),
  setBetaTester: (id: string, betaTester: boolean) =>
    apiClient.patch<{ user: AdminBetaTester }>(`/api/admin/users/${id}/beta`, { betaTester }),
  audit: () => apiClient.get<{ events: AdminAuditEvent[] }>('/api/admin/audit'),
};
