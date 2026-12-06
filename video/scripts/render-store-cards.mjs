// Renders the store cards in the event-art style (src/StoreCards.tsx), sorted for upload:
//   out/store-upload/app-store/<en-US|ru|uk>/<iphone-6.9|iphone-6.3|ipad-13>/NN.png   (1320×2868, 1206×2622, 2064×2752)
//   out/store-upload/google-play/<en-US|ru-RU|uk>/phone/NN.png              (1080×1920)
//   out/store-upload/google-play/<en-US|ru-RU|uk>/tablet/NN.png             (2560×1440, 7" and 10" tablets)
//   out/store-upload/google-play/<en-US|ru-RU|uk>/feature-graphic.png       (1024×500)
// Usage: node scripts/render-store-cards.mjs [filter]   e.g. "iphone-uk" or "play-ru-03"
import { bundle } from '@remotion/bundler';
import { getCompositions, openBrowser, renderStill } from '@remotion/renderer';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const STORE = { iphone: ['app-store', 'iphone-6.9'], iphone63: ['app-store', 'iphone-6.3'], ipad: ['app-store', 'ipad-13'], play: ['google-play', 'phone'], tablet: ['google-play', 'tablet'] };
const LOCALE = {
  'app-store': { en: 'en-US', ru: 'ru', uk: 'uk' },
  'google-play': { en: 'en-US', ru: 'ru-RU', uk: 'uk' },
};

const filter = process.argv[2] ?? '';
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const puppeteerInstance = await openBrowser('chrome');
const stills = (await getCompositions(serveUrl, { puppeteerInstance })).filter((c) => c.id.startsWith('store-') && c.id.includes(filter));
for (const composition of stills) {
  const { n, lang, device } = composition.defaultProps;
  if (!device) {
    // Google Play feature graphic
    const dir = path.resolve('out/store-upload/google-play', LOCALE['google-play'][lang]);
    mkdirSync(dir, { recursive: true });
    await renderStill({ composition, serveUrl, puppeteerInstance, output: path.join(dir, 'feature-graphic.png'), inputProps: composition.defaultProps, overwrite: true });
    console.log(composition.id);
    continue;
  }
  const [store, kind] = STORE[device];
  const dir = path.resolve('out/store-upload', store, LOCALE[store][lang], kind);
  mkdirSync(dir, { recursive: true });
  await renderStill({ composition, serveUrl, puppeteerInstance, output: path.join(dir, `${String(n).padStart(2, '0')}.png`), inputProps: composition.defaultProps, overwrite: true });
  console.log(composition.id);
}
await puppeteerInstance.close({ silent: true });
console.log('rendered', stills.length);
process.exit(0);
