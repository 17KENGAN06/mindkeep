import { Cloud, CloudLightning, CloudRain, CloudSun, Sun, type LucideIcon } from 'lucide-react';

/** Inner weather, the diary's mood scale: 1 storm … 5 sunny. Labels: `diary.weather.<key>`. */
export const WEATHER: { value: number; key: string; Icon: LucideIcon }[] = [
  { value: 1, key: 'storm', Icon: CloudLightning },
  { value: 2, key: 'rain', Icon: CloudRain },
  { value: 3, key: 'cloudy', Icon: Cloud },
  { value: 4, key: 'clear', Icon: CloudSun },
  { value: 5, key: 'sunny', Icon: Sun },
];

export function weatherFor(mood: number | null | undefined) {
  return WEATHER.find((item) => item.value === mood) ?? null;
}

/** The state's colour (CSS variable per theme, see index.css). */
export function moodColor(mood: number): string {
  return `var(--mood-${mood})`;
}

/** A soft fill of the state's colour for backgrounds. */
export function moodSoft(mood: number, percent = 18): string {
  return `color-mix(in srgb, var(--mood-${mood}) ${percent}%, transparent)`;
}

/** Preset tags are stored by key and shown translated (`diary.tags.<key>`); own tags as typed. */
export const PRESET_TAGS = [
  'work',
  'study',
  'sport',
  'sleep',
  'family',
  'friends',
  'rest',
  'travel',
  'stress',
  'illness',
] as const;

export function isPresetTag(tag: string): tag is (typeof PRESET_TAGS)[number] {
  return (PRESET_TAGS as readonly string[]).includes(tag);
}

export const LOAD_LEVELS = [1, 2, 3, 4] as const;
export const LOAD_KEYS: Record<number, string> = { 1: 'light', 2: 'normal', 3: 'heavy', 4: 'tooMuch' };
