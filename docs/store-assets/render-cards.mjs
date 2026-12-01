// Renders the store screenshot cards (src/card.html + src/cards.json) with headless Microsoft Edge.
//   node docs/store-assets/render-cards.mjs [en,ru] [all|6.9|6.3|play|ipad] [cardNumbers e.g. 1,3]
// Output: out/app-store-6.9/<LANG>/NN.png (1320×2868), out/app-store-6.3/<LANG>/NN.png (1206×2622),
//         out/google-play/<LANG>/NN.png (1080×1920), out/app-store-ipad-13/<LANG>/NN.png (2064×2752, only
//         when asked for with "ipad"). Raw phone screenshots go in raw/<lang>/, iPad ones in raw/<lang>/ipad/
//         (gitignored).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const EXTRA = 200;

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
const EDGE = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find((p) => fs.existsSync(p));
if (!EDGE) throw new Error('Microsoft Edge not found');

const [langsArg = 'en,ru', sizesArg = 'all', cardsArg = ''] = process.argv.slice(2);
const SIZES = {
  '6.9': { dir: 'app-store-6.9', w: 1320, h: 2868, canvas: 2868 },
  '6.3': { dir: 'app-store-6.3', w: 1206, h: 2622, canvas: 2870 },
  play: { dir: 'google-play', w: 1080, h: 1920, canvas: 2347 },
  // iPad 13" (required once the app supports iPad). 2064/1320 zoom -> a 1320 x 1760 canvas.
  ipad: { dir: 'app-store-ipad-13', w: 2064, h: 2752, canvas: 1760, device: 'ipad' },
};
// "all" stays the phone sets; iPad cards need their own raw shots, so they are rendered on request.
const sizes = sizesArg === 'all' ? ['6.9', '6.3', 'play'] : sizesArg.split(',');
const cfg = JSON.parse(fs.readFileSync(path.join(here, 'src/cards.json'), 'utf8'));
const cardNumbers = cardsArg ? cardsArg.split(',').map(Number) : cfg.cards.map((_, i) => i + 1);

// Tiny static server over the repo so the page can fetch cards.json and load the raw shots.
const types = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const p = path.join(repo, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(repo) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[path.extname(p).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

let done = 0;
for (const lang of langsArg.split(',')) {
  for (const key of sizes) {
    const s = SIZES[key];
    const outDir = path.join(here, 'out', s.dir, lang.toUpperCase());
    fs.mkdirSync(outDir, { recursive: true });
    for (const n of cardNumbers) {
      const out = path.join(outDir, `${String(n).padStart(2, '0')}.png`);
      const url = `http://127.0.0.1:${port}/docs/store-assets/src/card.html?lang=${lang}&card=${n}&h=${s.canvas}&w=${s.w}${s.device ? `&device=${s.device}` : ''}`;
      await new Promise((resolve, reject) => {
        // Edge must run while our server answers, so call it asynchronously.
        import('node:child_process').then(({ execFile }) =>
          // Headless Edge's viewport is a little shorter than the window, so render taller and crop.
          execFile(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
            '--timeout=6000', '--virtual-time-budget=15000', `--window-size=${s.w + EXTRA},${s.h + EXTRA}`, `--screenshot=${out}`, url],
          (err) => (err && !fs.existsSync(out) ? reject(err) : resolve())));
      });
      cropPng(out, s.w, s.h);
      done++;
      console.log(`${lang} ${key} card ${n} -> ${path.relative(repo, out)}`);
    }
  }
}
server.close();
console.log('rendered', done);
void execFileSync;

/** Crops an 8-bit RGB/RGBA PNG in place to its top-left w×h (no extra libraries). */
function cropPng(file, w, h) {
  const buf = fs.readFileSync(file);
  let pos = 8, W = 0, H = 0, ct = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), type = buf.toString('ascii', pos + 4, pos + 8), data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { W = data.readUInt32BE(0); H = data.readUInt32BE(4); ct = data[9]; if (data[8] !== 8 || data[12] !== 0) throw new Error('unsupported PNG'); }
    if (type === 'IDAT') idat.push(data);
    pos += 12 + len;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : 0;
  if (!bpp) throw new Error('unsupported PNG colour type ' + ct);
  if (W < w || H < h) throw new Error(`screenshot ${W}x${H} smaller than ${w}x${h}`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = W * bpp, px = Buffer.alloc(H * stride);
  for (let y = 0; y < H; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), o = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[o + x - bpp] : 0, b = y ? px[o - stride + x] : 0, c = x >= bpp && y ? px[o - stride + x - bpp] : 0;
      let v = src[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[o + x] = v & 255;
    }
  }
  const rowLen = w * bpp, outRaw = Buffer.alloc(h * (rowLen + 1));
  for (let y = 0; y < h; y++) px.copy(outRaw, y * (rowLen + 1) + 1, y * stride, y * stride + rowLen);
  const crcT = new Int32Array(256).map((_, q) => { let c = q; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = ct;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(outRaw)), chunk('IEND', Buffer.alloc(0))]));
}
