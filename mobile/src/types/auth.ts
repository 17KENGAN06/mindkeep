export type User = {
  id: string;
  name: string;
  email: string;
  timezone: string;
  role: 'USER' | 'ADMIN';
  hasPassword?: boolean;
  /** Google is linked for sign-in (older API responses omit it). */
  hasGoogle?: boolean;
  /** Sign in with Apple is linked (iOS). */
  hasApple?: boolean;
  plan?: 'FREE' | 'PLUS' | 'PRO';
  planInterval?: 'MONTH' | 'YEAR' | null;
  planExpiresAt?: string | null;
  cancelAtPeriodEnd?: boolean;
  /** Where the paid plan comes from: web (Stripe) or an app store. Older APIs omit it. */
  planSource?: 'stripe' | 'app_store' | 'play_store' | null;
  betaTester?: boolean;
  /** Free Plus trial: `plan` stays FREE while it runs. Older APIs omit it. */
  trialActive?: boolean;
  trialEndsAt?: string | null;
  onboardingCompleted?: boolean;
  enabledModules?: string[];
  createdAt: string;
  updatedAt: string;
};

export type AuthResponse = {
  user: User;
  /** Native clients only. The website keeps the JWT in an httpOnly cookie. */
  token?: string;
  refreshToken?: string;
};

export type AuthDevice = {
  id: string;
  kind: 'browser' | 'native';
  current: boolean;
  createdAt: string;
  expiresAt: string;
};

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};
