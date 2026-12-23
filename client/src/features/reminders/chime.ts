import { soundIsOn } from '@/features/reminders/localState';

/** Soft sounds made in the browser, so there are no files to load. */
export type Chime = 'water' | 'diary' | 'workEnd' | 'restEnd';

type Note = { at: number; hz: number; to?: number; length: number; level: number };

const NOTES: Record<Chime, Note[]> = {
  // Two drops: a short rise in pitch each.
  water: [
    { at: 0, hz: 520, to: 880, length: 0.28, level: 0.16 },
    { at: 0.2, hz: 660, to: 1100, length: 0.42, level: 0.13 },
  ],
  // A calm rising chord.
  diary: [
    { at: 0, hz: 392, length: 1.1, level: 0.09 },
    { at: 0.16, hz: 493.88, length: 1.1, level: 0.08 },
    { at: 0.32, hz: 587.33, length: 1.4, level: 0.08 },
  ],
  // A part is done: three bells coming down to rest.
  workEnd: [
    { at: 0, hz: 783.99, length: 1.3, level: 0.12 },
    { at: 0.28, hz: 659.25, length: 1.4, level: 0.11 },
    { at: 0.56, hz: 523.25, length: 2.2, level: 0.12 },
  ],
  // The rest is over: two light notes going up.
  restEnd: [
    { at: 0, hz: 523.25, length: 0.7, level: 0.11 },
    { at: 0.18, hz: 783.99, length: 1.5, level: 0.11 },
  ],
};

/** A new round starts while the last note of the one before still fades, so there is no silence. */
const ROUND_SECONDS: Record<Chime, number> = { water: 1, diary: 1.4, workEnd: 2.2, restEnd: 1.4 };

let context: AudioContext | null = null;

/** Browsers allow sound only after the person touched the page. */
function unlock() {
  try {
    context ??= new AudioContext();
    void context.resume().catch(() => undefined);
  } catch {
    // No Web Audio: reminders stay silent.
  }
}

/** Call once from the signed-in layout; returns the cleanup. */
export function prepareChimes(): () => void {
  const stop = () => {
    window.removeEventListener('pointerdown', touch);
    window.removeEventListener('keydown', touch);
  };
  const touch = () => {
    unlock();
    stop();
  };
  window.addEventListener('pointerdown', touch);
  window.addEventListener('keydown', touch);
  return stop;
}

let hush: (() => void) | null = null;

/** Stops a long chime: the person noticed it. */
export function stopChime(): void {
  hush?.();
  hush = null;
}

/**
 * Plays a chime once, or softly on and on for about `seconds`. The rounds are planned on the sound
 * card's own clock, so they stay on time in a hidden tab, where page timers are slowed down.
 */
export function playChime(chime: Chime, seconds = 0): void {
  stopChime();
  if (!soundIsOn() || !context || context.state === 'closed') return;
  const audio = context;
  const every = ROUND_SECONDS[chime];
  const rounds = Math.max(1, Math.ceil(seconds / every));
  const output = audio.createGain();
  output.connect(audio.destination);
  let stopped = false;
  hush = () => {
    stopped = true;
    output.gain.setTargetAtTime(0, audio.currentTime, 0.08);
    window.setTimeout(() => output.disconnect(), 600);
  };
  const play = () => {
    if (stopped) return;
    for (let round = 0; round < rounds; round += 1) {
      const start = audio.currentTime + 0.03 + round * every;
      for (const note of NOTES[chime]) {
        const wave = audio.createOscillator();
        const volume = audio.createGain();
        const from = start + note.at;
        const until = from + note.length;
        wave.type = 'sine';
        wave.frequency.setValueAtTime(note.hz, from);
        if (note.to) {
          wave.frequency.exponentialRampToValueAtTime(note.to, from + note.length * 0.4);
        }
        volume.gain.setValueAtTime(0.0001, from);
        volume.gain.exponentialRampToValueAtTime(note.level, from + 0.02);
        volume.gain.exponentialRampToValueAtTime(0.0001, until);
        wave.connect(volume).connect(output);
        wave.start(from);
        wave.stop(until + 0.05);
      }
    }
  };
  if (audio.state === 'running') play();
  else void audio.resume().then(play, () => undefined);
}
