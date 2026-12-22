import { useTranslation } from 'react-i18next';
import { Cloud } from 'lucide-react';
import { moodColor, moodSoft, weatherFor, weatherScale } from '@/features/diary/weather';

/** The big round "weather" of the day, coloured by the chosen state. */
export function WeatherOrb({ mood, date, size = 'lg' }: { mood: number | null; date: string; size?: 'sm' | 'lg' }) {
  const weather = weatherFor(mood, date);
  const Icon = weather?.Icon ?? Cloud;
  const box = size === 'lg' ? 'h-24 w-24' : 'h-11 w-11';
  const icon = size === 'lg' ? 'h-11 w-11' : 'h-5 w-5';
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full transition-[background-color,color,transform] duration-300 ${box} ${
        weather ? '' : 'border border-dashed border-line text-muted'
      }`}
      style={
        weather
          ? { backgroundColor: moodSoft(weather.value, 22), color: moodColor(weather.value) }
          : undefined
      }
      aria-hidden
    >
      <Icon key={weather?.label ?? 'none'} className={`${icon} animate-[diary-pop_320ms_ease-out]`} strokeWidth={1.75} />
    </span>
  );
}

type WeatherPickerProps = {
  value: number | null;
  /** The day being marked: in winter rain and storm read as snow and blizzard. */
  date: string;
  onChange: (mood: number) => void;
  compact?: boolean;
};

/** Five states to tap: storm, rain, cloudy, clear, sunny (blizzard and snow in winter). */
export function WeatherPicker({ value, date, onChange, compact = false }: WeatherPickerProps) {
  const { t } = useTranslation();
  return (
    <div role="radiogroup" aria-label={t('diary.weather.question')} className="grid grid-cols-5 gap-1.5 sm:gap-2">
      {weatherScale(date).map(({ value: mood, key, label, Icon }) => {
        const active = value === mood;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(mood)}
            title={compact ? t(`diary.weather.${label}`) : undefined}
            className={`flex min-w-0 flex-col items-center gap-1 rounded-2xl px-1 ring-1 transition duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
              compact ? 'py-2.5' : 'py-3'
            } ${active ? 'scale-[1.04] ring-transparent' : 'ring-line hover:ring-brand-400/40'}`}
            style={
              active
                ? { backgroundColor: moodSoft(mood, 20), color: moodColor(mood) }
                : undefined
            }
          >
            <Icon
              className={`${compact ? 'h-5 w-5' : 'h-6 w-6'} ${active ? '' : 'text-muted'}`}
              strokeWidth={1.75}
              aria-hidden
            />
            <span
              className={
                compact ? 'sr-only' : `max-w-full truncate text-[0.6875rem] font-medium ${active ? '' : 'text-muted'}`
              }
            >
              {t(`diary.weather.${label}`)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
