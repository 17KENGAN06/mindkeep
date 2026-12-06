// Renders every story and highlight cover into out/stories/<folder>/<file>.png
// (App Store / Google Play screenshots go to out/store-screenshots/<folder>/).
// Usage: node scripts/render-stories.mjs [filter]
import { bundle } from '@remotion/bundler';
import { getCompositions, openBrowser, renderStill } from '@remotion/renderer';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const filter = process.argv[2] ?? '';
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const puppeteerInstance = await openBrowser('chrome');
const stills = (await getCompositions(serveUrl, { puppeteerInstance })).filter((c) => c.id.startsWith('story-'));
let count = 0;
for (const composition of stills) {
  const { folder, file } = composition.defaultProps;
  if (!`${folder}/${file}`.includes(filter)) continue;
  const base = folder.startsWith('appstore') || folder.startsWith('play') ? 'out/store-screenshots' : folder.endsWith('-post') ? 'out/posts' : 'out/stories';
  const dir = path.resolve(base, folder);
  mkdirSync(dir, { recursive: true });
  await renderStill({ composition, serveUrl, puppeteerInstance, output: path.join(dir, `${file}.png`), inputProps: composition.defaultProps, overwrite: true });
  count += 1;
}
await puppeteerInstance.close({ silent: true });
console.log('rendered', count);
process.exit(0);
