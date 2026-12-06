// Synthesizes the reel's sound effects into public/sfx/*.wav (16-bit mono, 44.1 kHz).
// Run: node scripts/make-sfx.mjs. No samples are downloaded, so there are no licence questions.
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 44100;
const OUT = new URL('../public/sfx/', import.meta.url);
mkdirSync(OUT, { recursive: true });

function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const gain = peak > 0.98 ? 0.98 / peak : 1;
  samples.forEach((s, i) => data.writeInt16LE(Math.round(s * gain * 32767), i * 2));
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

const render = (seconds, fn) => Array.from({ length: Math.round(seconds * RATE) }, (_, i) => fn(i / RATE));
const save = (name, samples) => writeFileSync(new URL(`${name}.wav`, OUT), wav(samples));
const env = (t, attack, decay) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));
const sin = (f, t) => Math.sin(2 * Math.PI * f * t);
let seed = 7;
const noise = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed / 2147483647) * 2 - 1;
};

// Lamp switch: a short click with a low body.
save('lamp', render(0.25, (t) => 0.9 * noise() * env(t, 0.0005, 0.004) + 0.5 * sin(120, t) * env(t, 0.001, 0.04)));

// Phone notification: two bright notes.
save(
  'ping',
  render(0.45, (t) => {
    const a = sin(1320, t) * env(t, 0.003, 0.08);
    const b = t > 0.07 ? sin(1760, t - 0.07) * env(t - 0.07, 0.003, 0.12) : 0;
    return 0.35 * (a + b) + 0.08 * sin(3520, t) * env(t, 0.002, 0.03);
  }),
);

// Squat: a soft low thump with a little air.
let lp = 0;
save(
  'thump',
  render(0.35, (t) => {
    lp += 0.08 * (noise() - lp);
    return 0.8 * sin(70 - 30 * t, t) * env(t, 0.004, 0.09) + 0.4 * lp * env(t, 0.01, 0.06);
  }),
);

// Task tick: a quick rising pop.
save(
  'tick',
  render(0.3, (t) => {
    const f = 600 + 1400 * Math.min(1, t / 0.05);
    return 0.45 * sin(f, t) * env(t, 0.002, 0.06) + 0.25 * sin(2 * f, t) * env(t, 0.002, 0.03);
  }),
);

// Caption change: a soft filtered whoosh.
let w = 0;
save(
  'whoosh',
  render(0.6, (t) => {
    const shape = Math.sin(Math.PI * Math.min(1, t / 0.6)) ** 2;
    w += (0.02 + 0.1 * shape) * (noise() - w);
    return 0.9 * w * shape;
  }),
);

// Evening: a slow falling tone for the tired one.
save(
  'down',
  render(1.4, (t) => {
    const f = 330 * Math.pow(0.5, t / 1.4);
    return 0.3 * (sin(f, t) + 0.4 * sin(f * 1.5, t)) * env(t, 0.05, 0.6);
  }),
);

// Flickering lamp: an electric buzz in bursts.
save(
  'buzz',
  render(0.6, (t) => {
    const on = Math.floor(t * 26) % 3 !== 1 ? 1 : 0;
    const saw = ((t * 100) % 1) * 2 - 1;
    return 0.22 * on * (saw + 0.3 * noise()) * env(t, 0.01, 0.35);
  }),
);

// Win: a bright major chord.
save(
  'win',
  render(2.2, (t) =>
    [523.25, 659.25, 783.99, 1046.5].reduce(
      (sum, f, i) => sum + (t > i * 0.06 ? 0.16 * sin(f, t) * env(t - i * 0.06, 0.01, 0.7) : 0),
      0,
    ),
  ),
);

// Laptop key, footstep, page turn.
save('key', render(0.09, (t) => 0.6 * noise() * env(t, 0.0005, 0.006) + 0.35 * sin(900, t) * env(t, 0.0005, 0.01)));
save('step', render(0.18, (t) => 0.8 * sin(95 - 120 * t, t) * env(t, 0.002, 0.035) + 0.25 * noise() * env(t, 0.001, 0.012)));
let pg = 0;
save(
  'page',
  render(0.4, (t) => {
    pg += 0.35 * (noise() - pg);
    return 0.7 * pg * Math.sin(Math.PI * Math.min(1, t / 0.4)) ** 1.5;
  }),
);
// A question hanging in the air: two notes going up, unresolved.
save(
  'ask',
  render(0.6, (t) => 0.3 * sin(294, t) * env(t, 0.01, 0.12) + (t > 0.16 ? 0.3 * sin(415, t - 0.16) * env(t - 0.16, 0.01, 0.2) : 0)),
);

// Background: a calm pad that swells and fades, about 20 s.
save(
  'pad',
  render(20.5, (t) => {
    const fade = Math.min(1, t / 2) * Math.min(1, (20.5 - t) / 2);
    const chord = t < 11 ? [110, 164.81, 220, 261.63] : [130.81, 196, 261.63, 329.63];
    const wobble = 1 + 0.003 * sin(0.3, t);
    return 0.06 * fade * chord.reduce((sum, f, i) => sum + sin(f * wobble, t) * (1 - i * 0.18), 0);
  }),
);

console.log('sfx written to', OUT.pathname);

// ---- Money reel. Appended after the others so their noise (and so their sound) stays the same.
// Everything here is soft on purpose: sine tones, rounded attacks (no clicks), little high end.
const soft = (t, attack) => Math.min(1, t / attack) ** 2; // eased attack, no click

// Coin: a warm, low "ting" with one small bounce.
const coinHit = (t) => soft(t, 0.004) * [1568, 2350, 3136].reduce((sum, f, i) => sum + (0.22 / (i + 1.5)) * sin(f, t) * Math.exp(-t / (0.12 / (1 + i))), 0);
save('coin', render(0.5, (t) => coinHit(t) + (t > 0.1 ? 0.35 * coinHit(t - 0.1) : 0)));

// Purchase: a soft two-note "ka-ching" on a muted bell, no drawer clack.
save(
  'cash',
  render(0.8, (t) => {
    const bell = (u, f) => (u > 0 ? soft(u, 0.006) * (0.2 * sin(f, u) + 0.06 * sin(2 * f, u)) * Math.exp(-u / 0.22) : 0);
    return 0.08 * sin(150, t) * soft(t, 0.01) * Math.exp(-t / 0.05) + bell(t - 0.02, 1046.5) + bell(t - 0.12, 1318.5);
  }),
);

// Camera shutter (kept for later reels): two soft taps.
save(
  'shutter',
  render(0.25, (t) => {
    const tap = (u) => (u > 0 ? 0.3 * sin(900, u) * soft(u, 0.002) * Math.exp(-u / 0.015) : 0);
    return tap(t) + 0.8 * tap(t - 0.07);
  }),
);

// Card declined (kept for later reels): two gentle falling sine notes.
save(
  'decline',
  render(0.7, (t) => {
    const note = (f, u, len) => (u > 0 && u < len + 0.2 ? 0.18 * sin(f, u) * soft(u, 0.02) * Math.exp(-Math.max(0, u - len) / 0.06) : 0);
    return note(392, t, 0.14) + note(311, t - 0.2, 0.3);
  }),
);

// Cold open: a soft low swell-and-thump, felt more than heard.
save(
  'hit',
  render(1.4, (t) => 0.55 * sin(55 + 25 * Math.exp(-t / 0.08), t) * soft(t, 0.015) * Math.exp(-t / 0.45) + 0.12 * sin(110, t) * soft(t, 0.02) * Math.exp(-t / 0.25)),
);

// Rewind: a smooth sine glide upwards with a light wobble, fading in and out.
let rwPhase = 0;
save(
  'rewind',
  render(1.0, (t) => {
    const f = 330 + 900 * (t / 1.0) ** 1.4;
    rwPhase += (2 * Math.PI * f * (1 + 0.03 * Math.sin(2 * Math.PI * 9 * t))) / RATE;
    const shape = Math.sin(Math.PI * Math.min(1, t / 1.0)) ** 1.5;
    return 0.22 * shape * (Math.sin(rwPhase) + 0.25 * Math.sin(2 * rwPhase));
  }),
);

// Receipt printer: a soft purring hum with a gentle flutter, no buzz.
save(
  'printer',
  render(1.3, (t) => {
    const shape = soft(t, 0.08) * Math.min(1, (1.3 - t) / 0.2);
    const flutter = 0.6 + 0.4 * Math.sin(2 * Math.PI * 14 * t);
    return 0.16 * shape * flutter * (sin(220, t) + 0.35 * sin(330, t));
  }),
);
console.log('money sfx written');

// Trip reel: a soft take-off, a low hum rising with a gentle airy swell. No hiss, no roar.
let plLp = 0;
save(
  'plane',
  render(2.4, (t) => {
    plLp += 0.02 * (noise() - plLp);
    const shape = Math.sin(Math.PI * Math.min(1, t / 2.4)) ** 1.2;
    const f = 90 + 70 * (t / 2.4) ** 1.5;
    return shape * (0.16 * sin(f, t) + 0.06 * sin(2 * f, t) + 0.9 * plLp);
  }),
);
console.log('plane written');

// Water reel: a soft water drop "bloop" (a sine that falls in pitch) and a gentle gulp.
save(
  'drop',
  render(0.5, (t) => {
    const f = 1400 * Math.exp(-t / 0.035) + 520;
    return 0.32 * Math.sin(2 * Math.PI * f * t) * Math.min(1, (t / 0.004) ** 2) * Math.exp(-t / 0.09) + 0.1 * sin(260, t) * Math.min(1, (t / 0.01) ** 2) * Math.exp(-t / 0.12);
  }),
);
save(
  'gulp',
  render(0.35, (t) => {
    const f = 180 + 120 * Math.exp(-t / 0.05);
    return 0.28 * Math.sin(2 * Math.PI * f * t) * Math.min(1, (t / 0.01) ** 2) * Math.exp(-t / 0.08);
  }),
);
console.log('water sfx written');
