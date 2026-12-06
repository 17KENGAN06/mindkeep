// Gentle mastering for a rendered reel, so nothing ever hits the ears:
//   soft compression -> a little less top end -> look-ahead peak limiter -> loudness -16 LUFS
//   (true peak -3 dB). The video stream is copied as is.
// Remotion's bundled ffmpeg only has loudnorm/volume among audio filters, so the dynamics are
// done here in plain JS on the raw samples.
// Run: node scripts/master-audio.mjs out/_work/03-money-raw.mp4 out/reels/03-money.mp4 [LUFS, default -16]
// An effects-only cut meant to go under a song is mastered quieter (-20) so it sits below it.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [input, output, loudness = '-16'] = process.argv.slice(2);
if (!input || !output) throw new Error('usage: master-audio.mjs <input.mp4> <output.mp4>');

const RATE = 48000;
const ffmpeg = (args) => execFileSync('npx', ['remotion', 'ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', ...args], { stdio: 'inherit', shell: process.platform === 'win32' });
const dir = mkdtempSync(join(tmpdir(), 'master-'));
const rawIn = join(dir, 'in.wav');
const rawOut = join(dir, 'out.wav');

ffmpeg(['-i', input, '-vn', '-ac', '2', '-ar', String(RATE), '-c:a', 'pcm_s16le', rawIn]);
// Find the WAV "data" chunk.
const wav = readFileSync(rawIn);
let pos = 12;
while (wav.toString('ascii', pos, pos + 4) !== 'data') pos += 8 + wav.readUInt32LE(pos + 4);
const pcm = wav.subarray(pos + 8, pos + 8 + wav.readUInt32LE(pos + 4));
const frames = pcm.length / 4;
const L = new Float32Array(frames);
const R = new Float32Array(frames);
for (let i = 0; i < frames; i += 1) {
  L[i] = pcm.readInt16LE(i * 4) / 32768;
  R[i] = pcm.readInt16LE(i * 4 + 2) / 32768;
}

const coef = (ms) => Math.exp(-1 / ((ms / 1000) * RATE));
const db = (x) => 20 * Math.log10(Math.max(x, 1e-9));
const fromDb = (x) => 10 ** (x / 20);

// 1. Soft compressor (stereo linked): threshold -22 dB, ratio 2.5, attack 20 ms, release 250 ms.
{
  const att = coef(20);
  const rel = coef(250);
  let env = 0;
  for (let i = 0; i < frames; i += 1) {
    const level = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    env = level > env ? att * env + (1 - att) * level : rel * env + (1 - rel) * level;
    const over = db(env) + 22;
    const gain = over > 0 ? fromDb(-over * (1 - 1 / 2.5)) : 1;
    L[i] *= gain;
    R[i] *= gain;
  }
}

// 2. Less top end: blend in a one-pole low-pass (~6.5 kHz), about -3 dB at the very top.
{
  const a = 1 - Math.exp((-2 * Math.PI * 6500) / RATE);
  let lpL = 0;
  let lpR = 0;
  for (let i = 0; i < frames; i += 1) {
    lpL += a * (L[i] - lpL);
    lpR += a * (R[i] - lpR);
    L[i] = 0.3 * L[i] + 0.7 * lpL;
    R[i] = 0.3 * R[i] + 0.7 * lpR;
  }
}

// 3. Look-ahead peak limiter (5 ms), ceiling 0.7, smooth release 80 ms: no transient gets through.
{
  const look = Math.round(0.005 * RATE);
  const rel = coef(80);
  const ceiling = 0.7;
  const need = new Float32Array(frames);
  for (let i = 0; i < frames; i += 1) {
    const peak = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    need[i] = peak > ceiling ? ceiling / peak : 1;
  }
  let gain = 1;
  for (let i = 0; i < frames; i += 1) {
    let target = 1;
    for (let k = i; k < Math.min(frames, i + look); k += 1) target = Math.min(target, need[k]);
    gain = target < gain ? gain + (target - gain) / Math.max(1, look / 4) : rel * gain + (1 - rel) * target;
    L[i] = Math.max(-ceiling, Math.min(ceiling, L[i] * gain));
    R[i] = Math.max(-ceiling, Math.min(ceiling, R[i] * gain));
  }
}

const out = Buffer.alloc(frames * 4);
for (let i = 0; i < frames; i += 1) {
  out.writeInt16LE(Math.round(L[i] * 32767), i * 4);
  out.writeInt16LE(Math.round(R[i] * 32767), i * 4 + 2);
}
const head = Buffer.alloc(44);
head.write('RIFF', 0);
head.writeUInt32LE(36 + out.length, 4);
head.write('WAVEfmt ', 8);
head.writeUInt32LE(16, 16);
head.writeUInt16LE(1, 20);
head.writeUInt16LE(2, 22);
head.writeUInt32LE(RATE, 24);
head.writeUInt32LE(RATE * 4, 28);
head.writeUInt16LE(4, 32);
head.writeUInt16LE(16, 34);
head.write('data', 36);
head.writeUInt32LE(out.length, 40);
writeFileSync(rawOut, Buffer.concat([head, out]));

// 4. Loudness and true peak, then back next to the untouched video.
ffmpeg([
  '-i', input,
  '-i', rawOut,
  '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
  '-af', `loudnorm=I=${loudness}:TP=-3:LRA=8`, '-ar', String(RATE), '-c:a', 'aac', '-b:a', '256k',
  output,
]);
rmSync(dir, { recursive: true, force: true });
console.log('mastered', output);
