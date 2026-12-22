import { useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import CalendarRange from 'lucide-react-native/icons/calendar-range';
import { fonts } from '../../config/fonts';
import type { AppLanguage } from '../../i18n';
import { formatMonthShort, shiftDateKey } from '../../utils/date';
import { useTheme } from '../theme/useTheme';
import { DiaryCard } from './DiaryCard';
import { useDiaryRange } from './useDiary';
import { moodColor, weatherScale } from './weather';

/** One dot and its share of the gap. */
const CELL = 17;
const DOT = 6.4;
const TOP = 18;
const WEEKS = 53;

/** ISO weekday of a YYYY-MM-DD key, 0 = Monday … 6 = Sunday. */
function mondayIndex(key: string): number {
  return (new Date(`${key}T12:00:00Z`).getUTCDay() + 6) % 7;
}

/** A year of inner weather: one dot per day, weeks as columns (the newest on the right). */
export function YearWeatherMap({ today, onOpenDay }: { today: string; onOpenDay: (date: string) => void }) {
  const { t, i18n } = useTranslation();
  const { colors, theme } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  // Start on a Monday so every column is one week; 53 weeks end with the current one.
  const start = shiftDateKey(today, -((WEEKS - 1) * 7 + mondayIndex(today)));
  const { data } = useDiaryRange(start, today);
  const scroll = useRef<ScrollView>(null);

  const byDate = useMemo(() => new Map((data ?? []).map((day) => [day.date, day.mood])), [data]);
  const days = useMemo(() => {
    const keys: string[] = [];
    for (let key = start; key <= today; key = shiftDateKey(key, 1)) keys.push(key);
    return keys;
  }, [start, today]);
  const marked = (data ?? []).filter((day) => day.mood !== null).length;

  return (
    <DiaryCard Icon={CalendarRange} title={t('diary.stats.yearTitle')} right={t('diary.stats.yearMarked', { count: marked })}>
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        // The current week is what people look for first.
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      >
        {/* One drawing instead of 371 buttons: the tap position says which day it was. */}
        <Pressable
          accessibilityLabel={`${t('diary.stats.yearTitle')}. ${t('diary.stats.yearMarked', { count: marked })}`}
          onPress={({ nativeEvent }) => {
            const column = Math.floor(nativeEvent.locationX / CELL);
            const row = Math.floor((nativeEvent.locationY - TOP) / CELL);
            const key = row >= 0 && row < 7 ? days[column * 7 + row] : undefined;
            if (key) onOpenDay(key);
          }}
        >
          <View pointerEvents="none">
            <Svg width={WEEKS * CELL} height={TOP + 7 * CELL}>
              {days.map((key, index) => {
                const mood = byDate.get(key);
                const cx = Math.floor(index / 7) * CELL + CELL / 2;
                const cy = TOP + (index % 7) * CELL + CELL / 2;
                return (
                  <Circle
                    key={key}
                    cx={cx}
                    cy={cy}
                    r={DOT}
                    fill={mood ? moodColor(mood, theme) : `${colors.ink}12`}
                    stroke={key === today ? colors.brand : 'none'}
                    strokeWidth={key === today ? 2 : 0}
                  />
                );
              })}
              {days.map((key, index) =>
                key.endsWith('-01') ? (
                  <SvgText
                    key={key}
                    x={Math.floor(index / 7) * CELL + 2}
                    y={11}
                    fill={colors.muted}
                    fontFamily={fonts.regular}
                    fontSize={10.5}
                  >
                    {formatMonthShort(Number(key.slice(0, 4)), Number(key.slice(5, 7)), language)}
                  </SvgText>
                ) : null,
              )}
            </Svg>
          </View>
        </Pressable>
      </ScrollView>
      <View style={styles.legend}>
        {[...weatherScale(today)].reverse().map(({ value, key, label }) => (
          <View key={key} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: moodColor(value, theme) }]} />
            <Text style={[styles.legendText, { color: colors.muted }]}>{t(`diary.weather.${label}`)}</Text>
          </View>
        ))}
      </View>
    </DiaryCard>
  );
}

const styles = StyleSheet.create({
  legend: { columnGap: 14, flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  legendItem: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  legendDot: { borderRadius: 5, height: 10, width: 10 },
  legendText: { fontFamily: fonts.regular, fontSize: 12 },
});
