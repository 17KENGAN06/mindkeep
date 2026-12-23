import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Vibration } from 'react-native';
import { readFocusSettings } from './focusSettings';

/** The site's soft signals as files: half a minute each, played round after round. */
const FILES = {
  work: require('../../../assets/sounds/focus_work.wav') as number,
  rest: require('../../../assets/sounds/focus_rest.wav') as number,
  next: require('../../../assets/sounds/focus_next.wav') as number,
};
export type FocusSound = keyof typeof FILES;

const BUZZ = [0, 250, 150, 250];
const BUZZ_EVERY_MS = 5000;

const players = new Map<FocusSound, AudioPlayer>();
let playing: AudioPlayer | null = null;
let buzzing: ReturnType<typeof setInterval> | null = null;

export function stopFocusSound(): void {
  if (buzzing) clearInterval(buzzing);
  buzzing = null;
  Vibration.cancel();
  try {
    playing?.pause();
  } catch {
    // The player is gone: nothing sounds.
  }
  playing = null;
}

/** Rings until stopFocusSound; `once` = plays through a single time. The phone's silent switch wins. */
export function playFocusSound(sound: FocusSound, once: boolean): void {
  stopFocusSound();
  Vibration.vibrate(BUZZ);
  if (!once) buzzing = setInterval(() => Vibration.vibrate(BUZZ), BUZZ_EVERY_MS);
  if (!readFocusSettings().sound) return;
  try {
    void setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
      shouldPlayInBackground: false,
    }).catch(() => undefined);
    let player = players.get(sound);
    if (!player) {
      player = createAudioPlayer(FILES[sound]);
      players.set(sound, player);
    }
    player.loop = !once;
    void player.seekTo(0).catch(() => undefined);
    player.play();
    playing = player;
  } catch {
    // No sound on this device: the screen and the vibration still tell.
  }
}
