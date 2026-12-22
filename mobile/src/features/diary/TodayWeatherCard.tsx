import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../components/AppIcon';
import { fonts } from '../../config/fonts';
import { hourInZone } from '../../utils/date';
import { useTheme } from '../theme/useTheme';
import { useDiaryDay, useSaveDiaryDay } from './useDiary';
import { weatherFor } from './weather';
import { WeatherOrb, WeatherPicker } from './WeatherPicker';

/** Evening hour (account time) from which an unmarked day asks "how was your day?". */
const EVENING_HOUR = 18;

/** Today's inner weather on Home: marked, it opens the day; not marked, five states to tap here. */
export function TodayWeatherCard({
  today,
  timeZone,
  progress,
  onOpen,
}: {
  today: string;
  timeZone: string;
  /** Changes when something on Home is ticked off: the goals line is counted again. */
  progress: string;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data, refetch } = useDiaryDay(today);
  const save = useSaveDiaryDay();
  const counted = useRef(progress);
  useEffect(() => {
    if (counted.current === progress) return undefined;
    counted.current = progress;
    // The tick is shown before it is saved: count once the save had time to land.
    const timer = setTimeout(() => void refetch(), 1200);
    return () => clearTimeout(timer);
  }, [progress, refetch]);
  if (!data) return null;

  const mood = data.day?.mood ?? null;
  const weather = weatherFor(mood, today);
  const evening = hourInZone(new Date(), timeZone) >= EVENING_HOUR;
  const title = weather
    ? t('diary.card.marked', { weather: t(`diary.weather.${weather.label}`) })
    : t(evening ? 'diary.card.evening' : 'diary.weather.question');

  return (
    <View style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${t(weather ? 'diary.card.open' : 'diary.card.write')}`}
        onPress={onOpen}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
      >
        <WeatherOrb mood={mood} date={today} size="sm" />
        <View style={styles.copy}>
          <Text style={[styles.title, { color: colors.ink }]}>{title}</Text>
          <Text style={[styles.note, { color: colors.muted }]}>
            {t('diary.card.goals', { done: data.summary.goals.done, total: data.summary.goals.total })}
          </Text>
        </View>
        <AppIcon name="chevron-forward" color={colors.muted} size={18} />
      </Pressable>
      {weather ? null : (
        <WeatherPicker
          compact
          date={today}
          value={null}
          onChange={(next) => save.mutate({ date: today, payload: { mood: next } })}
        />
      )}
      {save.isError ? (
        <Text accessibilityRole="alert" style={[styles.note, { color: colors.danger }]}>
          {t('diary.saveError')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, borderWidth: 1, gap: 12, padding: 14 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  copy: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  note: { fontFamily: fonts.regular, fontSize: 12.5 },
});
