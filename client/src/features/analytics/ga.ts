import { SITE_URL } from '@/seo/locale';

/**
 * Google Analytics 4 for the public pages of the website. Rules:
 *  - the script is loaded only after the visitor agrees (see consent.ts);
 *  - only public pages are reported; in the signed-in app measurement is switched off;
 *  - addresses are sent without their query, because some hold one-time tokens. Only utm_* stay.
 */
const MEASUREMENT_ID = 'G-DQ71HZQ8W2';
const COOKIE_SECONDS = 180 * 86_400;
const DISABLE_KEY = `ga-disable-${MEASUREMENT_ID}`;

type GtagWindow = Window & { dataLayer?: unknown[] } & Record<string, unknown>;
const win = window as unknown as GtagWindow;

/** Only the live site reports. In development set localStorage `mk_analytics_test` to `1` to try it. */
export function isAnalyticsAvailable(): boolean {
  if (import.meta.env.DEV) {
    try {
      return localStorage.getItem('mk_analytics_test') === '1';
    } catch {
      return false;
    }
  }
  return window.location.origin === SITE_URL;
}

// Read at startup: by the time the visitor agrees, the address may have changed.
const campaign = (() => {
  const utm = new URLSearchParams();
  new URLSearchParams(window.location.search).forEach((value, key) => {
    if (/^utm_[a-z]+$/.test(key)) utm.set(key, value);
  });
  return utm.toString();
})();

function cleanReferrer(): string {
  try {
    const url = new URL(document.referrer);
    return url.origin === window.location.origin ? `${SITE_URL}/` : url.origin + url.pathname;
  } catch {
    return '';
  }
}

let ready: Promise<void> | null = null;
let paused = true;
let lastPage: string | null = null;

// gtag.js only understands `arguments` objects, not arrays.
function gtag(..._args: unknown[]) {
  // eslint-disable-next-line prefer-rest-params
  (win.dataLayer ??= []).push(arguments);
}

type Page = { page_location: string; page_referrer: string; page_title: string };

/**
 * Loads Google's script on the first call. Google starts the tag by itself on the `js`
 * command and ignores the parameters of our `config`, so the settings and the clean page
 * address must be `set` before it. Otherwise it sends its own page view with the full URL.
 */
function load(page: Page): Promise<void> {
  // `set` also covers the events Google sends by itself (session start, engagement).
  gtag('set', page);
  ready ??= new Promise((resolve) => {
    gtag('set', {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_expires: COOKIE_SECONDS,
    });
    gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    gtag('js', new Date());
    gtag('config', MEASUREMENT_ID, { send_page_view: false });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
    script.onload = () => resolve();
    document.head.appendChild(script);
  });
  return ready;
}

/** `pathname` is a public page, e.g. `/ru/blog`. */
export function trackPageView(pathname: string) {
  paused = false;
  win[DISABLE_KEY] = false;
  const location = SITE_URL + pathname;
  if (location === lastPage) return;
  const first = lastPage === null;
  const page = {
    page_location: first && campaign ? `${location}?${campaign}` : location,
    page_referrer: lastPage ?? cleanReferrer(),
    page_title: document.title,
  };
  lastPage = location;
  void load(page);
  gtag('event', 'page_view', page);
}

export function trackStoreClick(store: 'app_store' | 'google_play') {
  gtag('event', 'app_store_click', { store });
}

/** Sent from the app right after sign-up, reported as if from the sign-up page. */
export function trackSignUp() {
  const page = { page_location: `${SITE_URL}/register`, page_referrer: lastPage ?? cleanReferrer(), page_title: 'Sign up' };
  win[DISABLE_KEY] = false;
  void load(page).then(() => {
    win[DISABLE_KEY] = false;
    gtag('event', 'sign_up', page);
    window.setTimeout(() => {
      win[DISABLE_KEY] = paused;
    }, 2000);
  });
}

/** Stops measuring: the visitor went into the app. */
export function pauseAnalytics() {
  paused = true;
  win[DISABLE_KEY] = true;
  lastPage = null;
}

/** The visitor said no (or changed their mind): stop and remove Google's cookies. */
export function revokeAnalytics() {
  pauseAnalytics();
  const host = window.location.hostname;
  for (const cookie of document.cookie.split('; ')) {
    const name = cookie.split('=')[0];
    if (!name || !/^_ga(_|$)/.test(name)) continue;
    for (const domain of ['', `; domain=${host}`, `; domain=.${host}`]) {
      document.cookie = `${name}=; path=/; max-age=0${domain}`;
    }
  }
}
