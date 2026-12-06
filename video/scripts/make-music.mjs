// Original soundtrack for the reel, synthesized: public/sfx/beat.wav (16-bit mono, 44.1 kHz, ~20.5 s).
// Cinematic / melodic electronic at 120 BPM (half-time feel), following the video's story:
//   0-3 s    piano intro, A minor, with a soft swell
//   3-11 s   pulse: arpeggio + sub + soft half-time kick, sidechained pad (the day)
//   11-15 s  breakdown: piano alone in reverb ("by evening")
//   15-20 s  lift to C major: brighter arp, four-on-the-floor, resolving chord
// Run: node scripts/make-music.mjs            -> beat.wav (Dopamine reel)
//      node scripts/make-music.mjs memory     -> beat-memory.wav (Memory reel): same form in D minor, other arp
//      node scripts/make-music.mjs money      -> beat-money.wav (Money reel): same form in G minor, other arp
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 44100;
const VARIANT = process.argv[2] ?? '';
const LENGTH = { trip: 26.5, water: 22.5, launch: 16.5, ad: 20.5, nutrition: 21.8, shadow: 28.2 }[VARIANT] ?? 20.5;
const TRANSPOSE = { memory: 5, money: -2, trip: 2, water: 4, launch: 0, ad: 0, nutrition: 5, shadow: 0 }[VARIANT] ?? 0;
const ARP_ORDER = { memory: [0, 2, 1, 3, 0, 2, 3, 1], money: [0, 3, 1, 2, 3, 1, 2, 0], trip: [0, 2, 3, 2, 1, 2, 3, 2], water: [0, 1, 3, 1, 2, 1, 3, 1], launch: [0, 2, 1, 3, 2, 3, 1, 2], ad: [0, 1, 2, 3, 1, 2, 3, 2], nutrition: [0, 2, 3, 1, 2, 3, 1, 3], shadow: [0, 2, 1, 3, 2, 1, 3, 2] }[VARIANT] ?? [0, 1, 2, 3, 2, 1, 2, 3];
const FILE = VARIANT ? `beat-${VARIANT}.wav` : 'beat.wav';
const OUT = new URL('../public/sfx/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const N = Math.round(LENGTH * RATE);
const dry = new Float32Array(N);
const send = new Float32Array(N); // goes through the reverb
const duck = new Float32Array(N).fill(1); // sidechain envelope from the kick

const TAU = 2 * Math.PI;
const sin = (f, t) => Math.sin(TAU * f * t);
let seed = 5;
const noise = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed / 2147483647) * 2 - 1;
};
const midi = (m) => 440 * 2 ** ((m + TRANSPOSE - 69) / 12);

function add(buffer, at, seconds, fn, gain = 1) {
  const start = Math.round(at * RATE);
  const count = Math.round(seconds * RATE);
  for (let i = 0; i < count && start + i < N; i += 1) buffer[start + i] += gain * fn(i / RATE);
}
const both = (at, seconds, fn, gain, wet) => {
  add(dry, at, seconds, fn, gain);
  add(send, at, seconds, fn, gain * wet);
};

// ---- Instruments
const piano = (f) => (t) => {
  let v = 0;
  for (let h = 1; h <= 7; h += 1) {
    const fh = f * h * (1 + 0.0004 * h * h);
    v += (Math.exp(-t * (1.2 + h * 0.9)) / h ** 1.25) * sin(fh, t);
  }
  return v * Math.min(1, t / 0.004) + 0.04 * noise() * Math.exp(-t / 0.01);
};
const arp = (f, bright) => (t) => {
  const tone = sin(f, t) + 0.32 * sin(3 * f, t) * bright + 0.12 * sin(5 * f, t) * bright + 0.2 * sin(2 * f * 1.003, t);
  return tone * Math.min(1, t / 0.003) * Math.exp(-t / 0.13);
};
const sub = (f) => (t) => sin(f, t) * Math.min(1, t / 0.01) * Math.exp(-t / 0.35);
const kick = (t) => sin(42 + 70 * Math.exp(-t / 0.025), t) * Math.exp(-t / 0.28);
const snap = (t) => noise() * (Math.exp(-t / 0.05) * 0.8 + (t > 0.012 ? Math.exp(-(t - 0.012) / 0.004) : 0) * 0.5);
let hpPrev = 0;
const shaker = (t) => {
  const n = noise();
  const hp = n - hpPrev;
  hpPrev = n;
  return hp * Math.exp(-t / 0.025) * Math.min(1, t / 0.006);
};
const pad = (notes, seconds, bright = 1) => (t) => {
  const swell = Math.min(1, t / 0.9) * Math.min(1, (seconds - t) / 0.6);
  return (
    notes.reduce((s, m) => {
      const f = midi(m);
      return s + sin(f * 0.998, t) + sin(f * 1.002, t) + 0.25 * bright * sin(2 * f, t);
    }, 0) * swell
  );
};
const swellNoise = (seconds) => {
  let lp = 0;
  return (t) => {
    const p = t / seconds;
    lp += (0.005 + 0.12 * p * p) * (noise() - lp);
    return lp * p * p;
  };
};

const BEAT = 0.5;
// Chords as MIDI notes (pad voicing) and bass roots.
const AM = { pad: [57, 60, 64, 71], root: 45, arp: [69, 72, 76, 79] }; // Am(add9)
const F = { pad: [53, 57, 60, 64], root: 41, arp: [65, 69, 72, 76] }; // Fmaj7
const C = { pad: [55, 60, 64, 67], root: 48, arp: [67, 72, 76, 79] };
const G = { pad: [55, 59, 62, 67], root: 43, arp: [67, 71, 74, 79] };

function section(from, chords, { kickEvery, bright, snapOn, shakers }) {
  chords.forEach((chord, bar) => {
    const at = from + bar * 4 * BEAT;
    both(at, 4 * BEAT, pad(chord.pad, 4 * BEAT, bright), 0.035, 0.6);
    for (let step = 0; step < 16; step += 1) {
      const t = at + (step * BEAT) / 4;
      // 16th arpeggio: up-down through the chord, accents on the beat.
      const order = ARP_ORDER;
      const note = midi(chord.arp[order[step % 8]] + (step >= 8 && bright > 1 ? 12 : 0));
      both(t, 0.3, arp(note, bright), step % 4 === 0 ? 0.075 : 0.05, 0.5);
      if (shakers) add(dry, t + (step % 2 ? 0.02 : 0), 0.06, shaker, step % 2 ? 0.05 : 0.03);
    }
    for (let beat = 0; beat < 4; beat += 1) {
      const t = at + beat * BEAT;
      if (beat % kickEvery === 0) {
        add(dry, t, 0.5, kick, 0.55);
        // Sidechain: pad/arp dip after every kick.
        const s = Math.round(t * RATE);
        for (let i = 0; i < 0.35 * RATE && s + i < N; i += 1) duck[s + i] = Math.min(duck[s + i], 0.35 + 0.65 * Math.min(1, i / (0.3 * RATE)));
      }
      if (snapOn && beat === 2) both(t, 0.25, snap, 0.12, 0.5);
      add(dry, t, BEAT, sub(midi(chord.root)), 0.22);
    }
  });
}

// Money reel: no soft intro. The beat starts on frame 0 (cold open), stops for the tape rewind
// (1.45-2.5 s), then: payday (2.5), the shopping month (4.5-10.5), day 30 on piano (10.5-14.1),
// the next month lifts (14.1) into the final chord.
function moneyForm() {
  section(0, [AM], { kickEvery: 1, bright: 1.1, snapOn: false, shakers: false });
  [60, 64, 67, 72].forEach((m, i) => both(2.5 + i * 0.25, 2, piano(midi(m)), 0.14, 0.8));
  both(2.5, 2, pad(C.pad, 2), 0.03, 0.7);
  section(4.5, [AM, F], { kickEvery: 2, bright: 1, snapOn: false, shakers: false });
  section(8.5, [C], { kickEvery: 1, bright: 1.1, snapOn: false, shakers: false });
  [[10.5, 57], [10.5, 64], [11.0, 71], [11.5, 72], [12.0, 69], [12.6, 53], [12.6, 60], [13.1, 69], [13.6, 67]].forEach(([at, m]) => both(at, 2, piano(midi(m)), 0.15, 1));
  both(10.5, 3.6, pad([45, 52, 57], 3.6), 0.03, 0.8);
  add(dry, 12.9, 1.2, swellNoise(1.2), 0.3);
  section(14.1, [F, G], { kickEvery: 1, bright: 1.1, snapOn: false, shakers: false });
  both(18.1, 1.35, pad(AM.pad, 1.35, 1.4), 0.035, 0.6);
  for (let step = 0; step < 5; step += 1) both(18.1 + step * 0.25, 0.3, arp(midi(AM.arp[step % 4] + 12), 1.1), 0.035, 0.5);
  add(dry, 18.1, 0.5, kick, 0.55);
  add(dry, 18.6, 0.5, kick, 0.55);
  add(dry, 19.1, 0.5, kick, 0.5);
  [48, 55, 60, 64, 67, 72, 76].forEach((m, i) => both(19.45 + i * 0.02, 1.05, piano(midi(m)), 0.11, 0.9));
  both(19.45, 1.05, pad(C.pad, 1.05, 1.4), 0.04, 0.8);
  add(dry, 19.45, 0.6, kick, 0.5);
}
// Trip reel, 26 s: a calm groove through month one and two (0-12 s), the year flies by with a
// lift and a swell (12-16.6), the airport is a breath on piano (16.8-19), take-off and A's first
// step lift again (19-23), then a warm final chord.
function tripForm() {
  section(0, [C, G, AM, F, C, G], { kickEvery: 2, bright: 1.05, snapOn: false, shakers: false });
  section(12, [F, G], { kickEvery: 1, bright: 1.25, snapOn: false, shakers: false });
  add(dry, 14.6, 2, swellNoise(2), 0.22);
  [[16.8, 64], [16.8, 69], [17.3, 72], [17.8, 76], [18.3, 74]].forEach(([at, m]) => both(at, 2, piano(midi(m)), 0.14, 1));
  both(16.8, 2.2, pad(AM.pad, 2.2), 0.03, 0.8);
  section(19, [F, G], { kickEvery: 1, bright: 1.3, snapOn: false, shakers: false });
  [48, 55, 60, 64, 67, 72, 76].forEach((m, i) => both(23 + i * 0.03, 3.4, piano(midi(m)), 0.11, 0.9));
  both(23, 3.4, pad(C.pad, 3.4, 1.2), 0.04, 0.8);
  add(dry, 23, 0.6, kick, 0.45);
}

// Water reel, 22 s: a light, airy groove for the morning (0-8 s), the day speeds up (8-12),
// the evening lifts (12-15), a breath on piano for A's first glass (15-18.8), a warm ending.
function waterForm() {
  section(0, [C, G, AM, F], { kickEvery: 2, bright: 1.05, snapOn: false, shakers: false });
  section(8, [C, G], { kickEvery: 1, bright: 1.2, snapOn: false, shakers: false });
  section(12, [AM, F], { kickEvery: 1, bright: 1.3, snapOn: false, shakers: false });
  add(dry, 13.6, 1.4, swellNoise(1.4), 0.2);
  [[15.2, 60], [15.2, 64], [15.7, 67], [16.2, 72], [16.8, 71], [17.4, 67], [18.0, 64]].forEach(([at, m]) => both(at, 2, piano(midi(m)), 0.14, 1));
  both(15.2, 3.6, pad(C.pad, 3.6), 0.03, 0.8);
  section(18.8, [F], { kickEvery: 1, bright: 1.2, snapOn: false, shakers: false });
  [48, 55, 60, 64, 67, 72, 76].forEach((m, i) => both(20.8 + i * 0.03, 1.7, piano(midi(m)), 0.11, 0.9));
  both(20.8, 1.7, pad(C.pad, 1.7, 1.2), 0.04, 0.8);
  add(dry, 20.8, 0.6, kick, 0.45);
}

// Launch reel, 16 s: a tense, sparse start (0-3.6 s, A minor), Green walks in and the beat
// drops as the phone flies up (3.6), the app tour on a driving groove (3.6-12.3), the cheer
// lifts into C major (12.3), a bright final chord under the logo.
function launchForm() {
  both(0, 3.6, pad(AM.pad, 3.6), 0.03, 0.8);
  [[0.2, 57], [1.2, 64], [2.2, 60], [3.0, 64]].forEach(([at, m]) => both(at, 1.6, piano(midi(m)), 0.13, 0.9));
  add(dry, 2.2, 1.4, swellNoise(1.4), 0.25);
  section(3.6, [C, G, AM, F], { kickEvery: 1, bright: 1.25, snapOn: false, shakers: false });
  section(11.6, [G], { kickEvery: 1, bright: 1.4, snapOn: false, shakers: false });
  [48, 55, 60, 64, 67, 72, 76].forEach((m, i) => both(13.1 + i * 0.03, 3.2, piano(midi(m)), 0.12, 0.9));
  both(13.1, 3.2, pad(C.pad, 3.2, 1.3), 0.045, 0.8);
  add(dry, 13.1, 0.6, kick, 0.5);
}

// Ad cut, 20 s: a tense two-bar hook, the phone slams in at 2.4 s and the beat drives a bright,
// steady groove under the feature tour (one feature per bar), lifting into C major for the finale.
function adForm() {
  both(0, 2.4, pad(AM.pad, 2.4), 0.03, 0.8);
  [[0.1, 57], [0.9, 64], [1.6, 60]].forEach(([at, m]) => both(at, 1.4, piano(midi(m)), 0.13, 0.9));
  add(dry, 1.2, 1.2, swellNoise(1.2), 0.28);
  section(2.4, [C, G, AM, F, C, G, F], { kickEvery: 1, bright: 1.3, snapOn: false, shakers: false });
  [48, 55, 60, 64, 67, 72, 76].forEach((m, i) => both(16.4 + i * 0.03, 4, piano(midi(m)), 0.12, 0.9));
  both(16.4, 4, pad(C.pad, 4, 1.3), 0.045, 0.8);
  add(dry, 16.4, 0.6, kick, 0.5);
}

// Nutrition reel, 18 s: an airy morning motif (0-3.2 s), a warm groove under the interface
// (3.2-8.7), it lifts for the run (8.7-11.7), a breath for the scale (11.7-15), a bright ending.
function nutritionForm() {
  [[0.1, 60], [0.5, 64], [0.9, 67], [1.3, 72], [1.9, 71], [2.4, 67]].forEach(([at, m]) => both(at, 1.6, piano(midi(m)), 0.13, 0.9));
  both(0, 3.2, pad(C.pad, 3.2), 0.03, 0.8);
  section(3.2, [C, AM, F], { kickEvery: 2, bright: 1.1, snapOn: false, shakers: false });
  section(9.2, [F], { kickEvery: 1, bright: 1.3, snapOn: false, shakers: false });
  [[11.4, 64], [11.4, 69], [12, 72], [12.6, 76], [13.4, 74]].forEach(([at, m]) => both(at, 2, piano(midi(m)), 0.13, 1));
  both(11.2, 3.8, pad(AM.pad, 3.8), 0.03, 0.8);
  section(15, [G, C], { kickEvery: 1, bright: 1.3, snapOn: false, shakers: false });
  // The platforms reveal: three rising notes, one per device, then the final chord.
  [[17.5, 72], [18, 76], [18.5, 79]].forEach(([at, m]) => both(at, 1.4, piano(midi(m)), 0.13, 0.9));
  [48, 55, 60, 64, 67, 72, 76].forEach((m, i) => both(19 + i * 0.03, 2.8, piano(midi(m)), 0.11, 0.9));
  both(19, 2.8, pad(C.pad, 2.8, 1.2), 0.04, 0.8);
  add(dry, 19, 0.6, kick, 0.45);
}


// Shadow reel, 28 s: a cold, tense gym (0-8.7 s, A minor, sparse kick), a lone piano at the doctor's
// (8.7-16), hope builds when Mint shows up (16-20.5), it drives on "Let's try together" and resolves
// in C major the moment the bar goes up (24.7).
function shadowForm() {
  [57, 64, 69, 72].forEach((m, i) => both(0 + i * 0.25, 2.4, piano(midi(m)), 0.13, 0.8));
  section(0, [AM, F, AM, F], { kickEvery: 2, bright: 0.9, snapOn: false, shakers: false });
  add(dry, 3.6, 1.0, swellNoise(1.0), 0.16);
  [[8.7, 57], [8.7, 64], [9.4, 72], [10.1, 71], [10.8, 69], [11.9, 53], [11.9, 60], [12.6, 69], [13.3, 67], [14.0, 64], [14.7, 52], [14.7, 59], [15.4, 64]].forEach(([at, m]) => both(at, 2.2, piano(midi(m)), 0.14, 1));
  both(8.7, 7.3, pad([45, 52, 57], 7.3), 0.03, 0.8);
  add(dry, 15.0, 1.0, swellNoise(1.0), 0.2);
  section(16, [F, G], { kickEvery: 2, bright: 1.05, snapOn: false, shakers: false });
  section(20, [AM, F], { kickEvery: 1, bright: 1.2, snapOn: true, shakers: true });
  add(dry, 23.4, 1.3, swellNoise(1.3), 0.24);
  section(24.7, [C], { kickEvery: 1, bright: 1.4, snapOn: true, shakers: true });
  [48, 55, 60, 64, 67, 72, 76].forEach((m, i) => both(24.7 + i * 0.03, 3.4, piano(midi(m)), 0.11, 0.9));
  both(24.7, 3.4, pad(C.pad, 3.4, 1.3), 0.04, 0.8);
}

/** Silence for the rewind in the Money reel, with short fades. */
const gate = (t) => (VARIANT === 'money' ? Math.max(Math.min(1, (1.45 - t) / 0.03), Math.min(1, (t - 2.47) / 0.02), 0) : 1);

if (VARIANT === 'money') moneyForm();
else if (VARIANT === 'trip') tripForm();
else if (VARIANT === 'water') waterForm();
else if (VARIANT === 'launch') launchForm();
else if (VARIANT === 'ad') adForm();
else if (VARIANT === 'nutrition') nutritionForm();
else if (VARIANT === 'shadow') shadowForm();
else {
// Intro: piano, A minor add9, with a swell into the first section.
[57, 64, 71, 72, 76].forEach((m, i) => both(0.1 + i * 0.42, 2.8 - i * 0.3, piano(midi(m)), 0.16, 0.8));
both(0.2, 2.8, pad(AM.pad, 2.8), 0.02, 0.8);
add(dry, 1.3, 1.7, swellNoise(1.7), 0.25);

// The day: Am - F - C - G.
section(3, [AM, F, C, G], { kickEvery: 2, bright: 1, snapOn: true, shakers: true });

// Evening: piano alone, slower, in reverb.
const breakNotes = [
  [11.0, 57], [11.0, 64], [11.5, 71], [12.0, 72], [12.5, 69],
  [13.0, 53], [13.0, 60], [13.5, 69], [14.0, 67], [14.5, 64],
];
breakNotes.forEach(([at, m]) => both(at, 2, piano(midi(m)), 0.15, 1));
both(11, 4, pad([45, 52, 57], 4), 0.03, 0.8);
add(dry, 13.6, 1.4, swellNoise(1.4), 0.3);

// The lift: F - G - Am - C, brighter, kick on every beat, ending on C major.
section(15, [F, G], { kickEvery: 1, bright: 1.6, snapOn: true, shakers: true });
both(17, 2, pad(AM.pad, 2, 1.4), 0.035, 0.6);
for (let step = 0; step < 8; step += 1) both(17 + step * 0.25, 0.3, arp(midi(AM.arp[step % 4] + 12), 1.6), 0.05, 0.5);
add(dry, 17, 0.5, kick, 0.55);
add(dry, 18, 0.5, kick, 0.55);
// Final chord rings out.
[48, 55, 60, 64, 67, 72, 76].forEach((m, i) => both(19 + i * 0.02, 1.5, piano(midi(m)), 0.11, 0.9));
both(19, 1.5, pad(C.pad, 1.5, 1.4), 0.04, 0.8);
add(dry, 19, 0.6, kick, 0.5);
}

// ---- Duck the sustained parts, then a small Freeverb-style reverb on the send.
for (let i = 0; i < N; i += 1) send[i] *= duck[i];
function comb(input, delay, feedback, damp) {
  const out = new Float32Array(input.length);
  const buf = new Float32Array(delay);
  let idx = 0;
  let store = 0;
  for (let i = 0; i < input.length; i += 1) {
    const y = buf[idx];
    store = y * (1 - damp) + store * damp;
    buf[idx] = input[i] + store * feedback;
    out[i] = y;
    idx = (idx + 1) % delay;
  }
  return out;
}
function allpass(input, delay, g) {
  const out = new Float32Array(input.length);
  const buf = new Float32Array(delay);
  let idx = 0;
  for (let i = 0; i < input.length; i += 1) {
    const b = buf[idx];
    buf[idx] = input[i] + b * g;
    out[i] = b - input[i];
    idx = (idx + 1) % delay;
  }
  return out;
}
const wet = new Float32Array(N);
for (const d of [1557, 1617, 1491, 1422, 1277, 1356]) {
  const c = comb(send, d, 0.84, 0.3);
  for (let i = 0; i < N; i += 1) wet[i] += c[i] / 6;
}
let rev = allpass(allpass(wet, 556, 0.5), 441, 0.5);

const mix = new Float32Array(N);
const SOFT = ['money', 'trip', 'water', 'launch', 'ad', 'nutrition'].includes(VARIANT);
let lowpass = 0;
let peak = 0;
for (let i = 0; i < N; i += 1) {
  const fadeOut = Math.min(1, (LENGTH - i / RATE) / 0.4);
  const raw = Math.tanh((dry[i] * (0.55 + 0.45 * duck[i]) + rev[i] * 0.9) * (SOFT ? 1.1 : 1.6)) * fadeOut * gate(i / RATE);
  // Money reel: a gentle low-pass (~5 kHz) takes the edge off the top.
  lowpass += SOFT ? 0.5 * (raw - lowpass) : raw - lowpass;
  mix[i] = lowpass;
  peak = Math.max(peak, Math.abs(mix[i]));
}
rev = null;
const gain = (SOFT ? 0.7 : 0.9) / peak;
const data = Buffer.alloc(N * 2);
for (let i = 0; i < N; i += 1) data.writeInt16LE(Math.round(mix[i] * gain * 32767), i * 2);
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
writeFileSync(new URL(FILE, OUT), Buffer.concat([head, data]));
console.log(FILE, 'written');
