import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import ArrowDownRight from 'lucide-react-native/icons/arrow-down-right';
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right';
import CalendarCheck2 from 'lucide-react-native/icons/calendar-check-2';
import Minus from 'lucide-react-native/icons/minus';
import Star from 'lucide-react-native/icons/star';
import { fonts } from '../../config/fonts';
import type { AppLanguage } from '../../i18n';
import type { DiaryDayFact, DiaryWeek } from '../../types/diary';
import { formatDayMonth, shiftDateKey, weekdayLong } from '../../utils/date';
import { useTheme } from '../theme/useTheme';
import { DiaryCard } from './DiaryCard';
import { hoursLabel } from './format';
import { moodColor, moodSoft, weatherFor } from './weather';

function percent(week: DiaryWeek): number | null {
  return week.goalsTotal > 0 ? Math.round((week.goalsDone / week.goalsTotal) * 100) : null;
}

function Trend({ now, before, unit = '' }: { now: number | null; before: number | null; unit?: string }) {
  const { i18n } = useTranslation();
  const { colors } = useTheme();
  if (now === null || before === null) return null;
  const diff = Math.round((now - before) * 10) / 10;
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : Minus;
  const tone = diff > 0 ? colors.brand : colors.muted;
  return (
    <View style={styles.trend}>
      <Icon color={tone} size={14} strokeWidth={2.2} />
      <Text style={[styles.trendText, { color: tone }]}>
        {diff > 0 ? '+' : ''}
        {diff.toLocaleString(i18n.resolvedLanguage)}
        {unit}
      </Text>
    </View>
  );
}

/** Last week against the week before: goals, work, energy, and the week's weather. */
export function WeekSummaryCard({
  last,
  previous,
  days,
  onOpenDay,
}: {
  last: DiaryWeek;
  previous: DiaryWeek;
  days: DiaryDayFact[];
  onOpenDay: (date: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors, theme } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const byDate = new Map(days.map((day) => [day.date, day]));
  const weekDays = Array.from({ length: 7 }, (_, i) => shiftDateKey(last.from, i));
  const nowPct = percent(last);
  const empty = last.goalsTotal === 0 && last.marked === 0 && last.minutes === 0;

  const stat = (label: string, value: string, trend?: React.ReactNode) => (
    <View style={[styles.stat, { backgroundColor: `${colors.ink}0a` }]}>
      <Text style={[styles.statLabel, { color: colors.muted }]} numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.statRow}>
        <Text
          style={[styles.statValue, { color: colors.ink }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {value}
        </Text>
        {trend}
      </View>
    </View>
  );

  return (
    <DiaryCard
      Icon={CalendarCheck2}
      title={t('diary.stats.weekTitle')}
      right={`${formatDayMonth(last.from, language)} – ${formatDayMonth(last.to, language)}`}
    >
      {empty ? (
        <Text style={[styles.text, { color: colors.muted }]}>{t('diary.stats.weekEmpty')}</Text>
      ) : (
        <>
          <View style={styles.week}>
            {weekDays.map((key) => {
              const weather = weatherFor(byDate.get(key)?.mood, key);
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={`${weekdayLong(key, language)}${weather ? `: ${t(`diary.weather.${weather.label}`)}` : ''}`}
                  onPress={() => onOpenDay(key)}
                  style={({ pressed }) => [
                    styles.day,
                    weather
                      ? { backgroundColor: moodSoft(weather.value, theme, 24), borderColor: 'transparent' }
                      : { borderColor: colors.line, borderStyle: 'dashed' },
                    key === last.bestDay && { borderColor: colors.brand, borderStyle: 'solid' },
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  {weather ? <weather.Icon color={moodColor(weather.value, theme)} size={19} strokeWidth={1.9} /> : null}
                </Pressable>
              );
            })}
          </View>
          <View style={styles.stats}>
            <View style={styles.statsRow}>
              {stat(
                t('diary.stats.goalsClosed'),
                nowPct === null ? '—' : `${nowPct}%`,
                <Trend now={nowPct} before={percent(previous)} unit="%" />,
              )}
              {stat(t('diary.stats.work'), hoursLabel(last.minutes, t))}
            </View>
            <View style={styles.statsRow}>
              {stat(
                t('diary.stats.tasksDone'),
                String(last.tasksDone),
                <Trend now={last.tasksDone} before={previous.tasksDone} />,
              )}
              {stat(
                t('diary.stats.energy'),
                last.energyAvg === null
                  ? '—'
                  : t('diary.energy.value', { value: last.energyAvg.toLocaleString(language) }),
                <Trend now={last.energyAvg} before={previous.energyAvg} />,
              )}
            </View>
          </View>
          {last.bestDay ? (
            <View style={styles.best}>
              <Star color={colors.brand} size={16} strokeWidth={2} />
              <Text style={[styles.text, { color: colors.muted }]}>
                {t('diary.stats.bestDay', { day: weekdayLong(last.bestDay, language) })}
              </Text>
            </View>
          ) : null}
        </>
      )}
    </DiaryCard>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  week: { flexDirection: 'row', gap: 6 },
  day: {
    alignItems: 'center',
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 1.5,
    flex: 1,
    justifyContent: 'center',
    maxWidth: 56,
  },
  stats: { gap: 8 },
  statsRow: { flexDirection: 'row', gap: 8 },
  stat: { borderRadius: 14, flex: 1, gap: 3, paddingHorizontal: 12, paddingVertical: 10 },
  statLabel: { fontFamily: fonts.regular, fontSize: 12 },
  statRow: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  statValue: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 17 },
  trend: { alignItems: 'center', flexDirection: 'row', gap: 1 },
  trendText: { fontFamily: fonts.semibold, fontSize: 12 },
  best: { alignItems: 'center', flexDirection: 'row', gap: 7 },
});
