import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { WeatherOrb, WeatherPicker } from '@/components/diary/WeatherPicker';
import { useDiaryDay, useSaveDiaryDay } from '@/features/diary/useDiary';
import { weatherFor } from '@/features/diary/weather';

/** Evening hour (account time) from which an unmarked day asks a bit louder. */
const EVENING_HOUR = 18;

function hourInZone(timeZone: string): number {
  try {
    return Number(
      new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone }).format(new Date()),
    );
  } catch {
    return new Date().getHours();
  }
}

/**
 * Today's inner weather on the dashboard. Marked: the state and a link to the day. Not marked:
 * five states to tap right here (in the evening the card asks "how was your day?").
 * Web only for now, so it is a card and never a notification (the app cannot mark it yet).
 */
export function TodayWeatherCard({ today, timeZone }: { today: string; timeZone: string }) {
  const { t } = useTranslation();
  const { data } = useDiaryDay(today);
  const save = useSaveDiaryDay();
  const mood = data?.day?.mood ?? null;
  const weather = weatherFor(mood, today);
  const evening = hourInZone(timeZone) >= EVENING_HOUR;

  if (!data) return null;

  return (
    <section className="dash-card rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5">
      <div className="flex items-center gap-3">
        <WeatherOrb mood={mood} date={today} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug text-ink">
            {weather
              ? t('diary.card.marked', { weather: t(`diary.weather.${weather.label}`) })
              : evening
                ? t('diary.card.evening')
                : t('diary.weather.question')}
          </p>
          <p className="text-xs text-muted">
            {t('diary.card.goals', { done: data.summary.goals.done, total: data.summary.goals.total })}
          </p>
        </div>
        <Link to="/diary" className="shrink-0 text-sm font-medium text-brand-500 no-underline">
          {weather ? t('diary.card.open') : t('diary.card.write')} →
        </Link>
      </div>
      {weather ? null : (
        <div className="mt-3">
          <WeatherPicker compact date={today} value={mood} onChange={(next) => save.mutate({ date: today, payload: { mood: next } })} />
        </div>
      )}
    </section>
  );
}
