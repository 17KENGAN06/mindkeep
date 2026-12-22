import type { ComponentType } from 'react';
import Cloud from 'lucide-react-native/icons/cloud';
import CloudLightning from 'lucide-react-native/icons/cloud-lightning';
import CloudRain from 'lucide-react-native/icons/cloud-rain';
import CloudSnow from 'lucide-react-native/icons/cloud-snow';
import CloudSun from 'lucide-react-native/icons/cloud-sun';
import Sun from 'lucide-react-native/icons/sun';
import type { ThemeMode } from '../../theme';
import { CloudBlizzard } from './CloudBlizzard';

export type WeatherIcon = ComponentType<{ color?: string; size?: number; strokeWidth?: number }>;

export type WeatherState = {
  /** Stored value, 1 storm … 5 sunny. */
  value: number;
  /** Stable key: the `diary.weather.<key>Line` descriptions. */
  key: string;
  /** Name shown: `diary.weather.<label>` (snow and blizzard in winter). */
  label: string;
  Icon: WeatherIcon;
};

/** Inner weather, the diary's mood scale: 1 storm … 5 sunny. Same as the site's weather.ts. */
export const WEATHER: WeatherState[] = [
  { value: 1, key: 'storm', label: 'storm', Icon: CloudLightning },
  { value: 2, key: 'rain', label: 'rain', Icon: CloudRain },
  { value: 3, key: 'cloudy', label: 'cloudy', Icon: Cloud },
  { value: 4, key: 'clear', label: 'clear', Icon: CloudSun },
  { value: 5, key: 'sunny', label: 'sunny', Icon: Sun },
];

/** In winter rain is snow and a storm is a blizzard: only the name and icon change, never the value. */
const WINTER: Record<string, Pick<WeatherState, 'label' | 'Icon'>> = {
  storm: { label: 'blizzard', Icon: CloudBlizzard },
  rain: { label: 'snow', Icon: CloudSnow },
};

/** December to February, by the day's own date (YYYY-MM-DD). */
export function isWinterDay(dateKey: string | null | undefined): boolean {
  if (!dateKey) return false;
  const month = Number(dateKey.slice(5, 7));
  return month === 12 || month === 1 || month === 2;
}

/** The scale as it reads on this day. */
export function weatherScale(dateKey?: string | null): WeatherState[] {
  if (!isWinterDay(dateKey)) return WEATHER;
  return WEATHER.map((item) => (WINTER[item.key] ? { ...item, ...WINTER[item.key] } : item));
}

export function weatherFor(mood: number | null | undefined, dateKey?: string | null): WeatherState | null {
  return weatherScale(dateKey).find((item) => item.value === mood) ?? null;
}

/** The site's --mood-1…5 (client/src/index.css): grey to brand green, never yellow. */
const MOOD_COLORS: Record<ThemeMode, readonly string[]> = {
  dark: ['#69726f', '#84928d', '#5d8d78', '#6fc59f', '#8fe6c0'],
  light: ['#b4bcba', '#8e9a96', '#93c9b1', '#26a176', '#0b7a55'],
};

export function moodColor(mood: number, theme: ThemeMode): string {
  return MOOD_COLORS[theme][Math.min(5, Math.max(1, mood)) - 1]!;
}

/** A soft fill of the state's colour for backgrounds. */
export function moodSoft(mood: number, theme: ThemeMode, percent = 18): string {
  const alpha = Math.round((percent / 100) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${moodColor(mood, theme)}${alpha}`;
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
