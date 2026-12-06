/** The Android app on Google Play. Pure module: the build-time prerender imports it too. */
export const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=cloud.mindkeep.app';

/** The iPhone app on the App Store (Apple ID 6821462960). Apple opens the visitor's own storefront. */
export const APP_STORE_ID = '6821462960';
export const APP_STORE_URL = `https://apps.apple.com/app/id${APP_STORE_ID}`;

/** Where on the site a store link sits; Play Console shows it as the traffic source. */
export type StorePlacement = 'home' | 'app' | 'footer' | 'strip' | 'settings' | 'banner' | 'steps';

/** Store page in the site language; `referrer` lets Play Console tell the placements apart. */
export function googlePlayUrl(placement: StorePlacement, lang: string): string {
  const referrer = encodeURIComponent(`utm_source=mindkeep.cloud&utm_medium=${placement}`);
  return `${GOOGLE_PLAY_URL}&hl=${encodeURIComponent(lang)}&referrer=${referrer}`;
}
