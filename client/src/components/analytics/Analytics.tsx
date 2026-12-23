import { ChartNoAxesColumn } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { env } from '@/config/env';
import { setAnalyticsConsent, useAnalyticsConsent } from '@/features/analytics/consent';
import {
  isAnalyticsAvailable,
  pauseAnalytics,
  revokeAnalytics,
  trackPageView,
  trackSignUp,
  trackStoreClick,
} from '@/features/analytics/ga';
import { useAuth } from '@/features/auth/useAuth';
import { isPublicPath, stripLocale } from '@/seo/locale';
import { useLocalePath } from '@/seo/useLocalePath';

const available = isAnalyticsAvailable() && !env.maintenanceMode;
const SIGN_UP_KEY = 'mk_analytics_sign_up';
const NEW_ACCOUNT_MS = 15 * 60_000;
/** The visitor looks at the page first; the question comes later. */
const BANNER_DELAY_MS = 8000;

/** A new account is reported once, whichever way the person signed up. */
function claimSignUp(createdAt: string): boolean {
  if (Math.abs(Date.now() - new Date(createdAt).getTime()) > NEW_ACCOUNT_MS) return false;
  try {
    if (localStorage.getItem(SIGN_UP_KEY) === createdAt) return false;
    localStorage.setItem(SIGN_UP_KEY, createdAt);
    return true;
  } catch {
    return false;
  }
}

/** Website statistics (public pages only) and the banner that asks for permission. */
export function Analytics() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { consent, settingsOpen } = useAnalyticsConsent();
  const isPublic = isPublicPath(stripLocale(pathname).path);
  const granted = available && consent === 'granted';
  const createdAt = user?.createdAt;
  const [bannerDue, setBannerDue] = useState(false);

  useEffect(() => {
    if (!available) return;
    const timer = window.setTimeout(() => setBannerDue(true), BANNER_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  // Runs after SeoHead's effect, so the page title is already the new one.
  useEffect(() => {
    if (!available) return;
    if (!granted) revokeAnalytics();
    else if (isPublic) trackPageView(pathname);
    else pauseAnalytics();
  }, [granted, isPublic, pathname]);

  useEffect(() => {
    if (granted && createdAt && claimSignUp(createdAt)) trackSignUp();
  }, [createdAt, granted]);

  useEffect(() => {
    if (!granted || !isPublic) return;
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (link?.hostname === 'apps.apple.com') trackStoreClick('app_store');
      else if (link?.hostname === 'play.google.com') trackStoreClick('google_play');
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [granted, isPublic]);

  const asking = consent === null && bannerDue;
  if (!available || !isPublic || !(asking || settingsOpen)) return null;
  return <ConsentBanner />;
}

/** "Accept" is the bright one; "Decline" keeps the same size and one click, as EU consent rules expect. */
function ConsentBanner() {
  const { t } = useTranslation();
  const { localize } = useLocalePath();
  return (
    <section
      aria-label={t('consent.label')}
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[70] rounded-3xl bg-panel p-4 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.55)] ring-1 ring-line transition duration-500 ease-out motion-reduce:transition-none sm:right-auto sm:left-5 sm:bottom-5 sm:w-[25rem] sm:p-5 starting:translate-y-6 starting:opacity-0"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-500">
          <ChartNoAxesColumn className="h-5 w-5" aria-hidden />
        </span>
        <p className="text-[0.9375rem] leading-snug font-semibold text-ink">{t('consent.title')}</p>
      </div>
      <p className="mt-3 text-[0.8125rem] leading-relaxed text-muted">
        {t('consent.text')}{' '}
        <Link to={localize('/cookies')} className="font-medium text-brand-500">
          {t('consent.more')}
        </Link>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Button variant="secondary" className="w-full" onClick={() => setAnalyticsConsent('denied')}>
          {t('consent.decline')}
        </Button>
        <Button className="w-full" onClick={() => setAnalyticsConsent('granted')}>
          {t('consent.accept')}
        </Button>
      </div>
    </section>
  );
}
