import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../components/AppIcon';
import { PullRefreshControl } from '../../components/PullRefreshControl';
import { SplitColumn, SplitRow } from '../../components/ResponsiveGrid';
import { SectionScrollView } from '../../components/SectionScrollView';
import { WIDE_CONTENT_MAX_WIDTH, useLayout } from '../../components/layout';
import { fonts } from '../../config/fonts';
import { DiaryCard } from '../../features/diary/DiaryCard';
import { DiaryTabs } from '../../features/diary/DiaryTabs';
import { useDiaryRange } from '../../features/diary/useDiary';
import { moodColor, moodSoft, weatherFor, weatherScale } from '../../features/diary/weather';
import { usePullToRefresh } from '../../features/sync/usePullToRefresh';
import { useRefreshOnFocus } from '../../features/sync/useRefreshOnFocus';
import { useTheme } from '../../features/theme/useTheme';
import { useAccountToday } from '../../features/time/useAccountToday';
import type { AppLanguage } from '../../i18n';
import type { MoreStackParamList } from '../../navigation/types';
import { formatMonthTitle, monthCells, weekdayLabels } from '../../utils/date';

/** The month of inner weather: every marked day is a coloured circle. */
export function DiaryMonthScreen() {
  const { t, i18n } = useTranslation();
  const { colors, theme } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const layout = useLayout();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { today, year: thisYear, month: thisMonth } = useAccountToday();
  // Months back from the current one, so the page follows the calendar by itself.
  const [back, setBack] = useState(0);
  const index = thisYear * 12 + (thisMonth - 1) - back;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const shown = `${year}-${String(month).padStart(2, '0')}`;
  useRefreshOnFocus('diary');

  const weeks = useMemo(() => {
    const cells = monthCells(year, month);
    return Array.from({ length: Math.ceil(cells.length / 7) }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  }, [year, month]);
  const from = weeks[0]![0]!.date;
  const to = weeks.at(-1)!.at(-1)!.date;
  const rangeQuery = useDiaryRange(from, to);
  const pull = usePullToRefresh(rangeQuery);

  const days = rangeQuery.data ?? [];
  const byDate = new Map(days.map((day) => [day.date, day]));
  const ofMonth = days.filter((day) => day.date.startsWith(shown));
  const marked = ofMonth.filter((day) => day.mood !== null);
  // Names follow the season of the month shown (snow and blizzard in winter).
  const scale = [...weatherScale(`${shown}-01`)].reverse();
  const counts = scale.map((item) => ({ ...item, count: marked.filter((day) => day.mood === item.value).length }));
  const withEnergy = ofMonth.filter((day) => day.energy !== null);
  const energyAvg =
    withEnergy.length > 0
      ? withEnergy.reduce((sum, day) => sum + (day.energy ?? 0), 0) / withEnergy.length
      : null;

  const arrow = (label: string, icon: 'chevron-back' | 'chevron-forward', delta: number, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => setBack((value) => Math.max(0, value + delta))}
      style={({ pressed }) => [
        styles.arrow,
        { borderColor: pressed ? colors.brand : colors.line },
        disabled && { opacity: 0.4 },
      ]}
    >
      <AppIcon name={icon} color={colors.ink} size={20} />
    </Pressable>
  );

  const title = formatMonthTitle(year, month, language);
  return (
    <SectionScrollView
      maxContentWidth={layout.isWide ? WIDE_CONTENT_MAX_WIDTH : undefined}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      refreshControl={
        <PullRefreshControl
          busy={pull.refreshing}
          onRefresh={() => void pull.onRefresh()}
          tintColor={colors.brand}
        />
      }
    >
      <DiaryTabs active="DiaryMonth" />
      <View style={styles.head}>
        <View style={styles.headCopy}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]} numberOfLines={1}>
            {title.charAt(0).toLocaleUpperCase(language) + title.slice(1)}
          </Text>
          <Text style={[styles.text, { color: colors.muted }]}>{t('diary.month.subtitle')}</Text>
        </View>
        {arrow(t('diary.month.prev'), 'chevron-back', 1)}
        {arrow(t('diary.month.next'), 'chevron-forward', -1, back === 0)}
      </View>
      {rangeQuery.isError ? (
        <Text style={[styles.text, { color: colors.danger }]}>{t('diary.loadError')}</Text>
      ) : null}

      <SplitRow wide={layout.isWide}>
        <SplitColumn wide={layout.isWide}>
          <DiaryCard>
            <View style={styles.month}>
              <View style={styles.week}>
                {weekdayLabels(language).map((label) => (
                  <Text key={label} style={[styles.weekday, { color: colors.muted }]} numberOfLines={1}>
                    {label}
                  </Text>
                ))}
              </View>
              {weeks.map((week) => (
                <View key={week[0]!.date} style={styles.week}>
                  {week.map((cell) => {
                    const entry = byDate.get(cell.date);
                    const weather = weatherFor(entry?.mood, cell.date);
                    const future = cell.date > today;
                    return (
                      <Pressable
                        key={cell.date}
                        accessibilityRole="button"
                        accessibilityLabel={
                          weather ? `${cell.date}: ${t(`diary.weather.${weather.label}`)}` : cell.date
                        }
                        accessibilityState={{ disabled: future }}
                        disabled={future}
                        onPress={() => navigation.push('Diary', { date: cell.date })}
                        style={({ pressed }) => [
                          styles.day,
                          { borderColor: cell.date === today ? colors.brand : 'transparent' },
                          weather
                            ? { backgroundColor: moodSoft(weather.value, theme, 24) }
                            : !future && { backgroundColor: `${colors.ink}08` },
                          !cell.inMonth && { opacity: 0.35 },
                          pressed && { opacity: 0.6 },
                        ]}
                      >
                        {weather ? (
                          <weather.Icon color={moodColor(weather.value, theme)} size={19} strokeWidth={1.9} />
                        ) : (
                          <Text
                            style={[styles.dayText, { color: colors.muted }, future && { opacity: 0.6 }]}
                          >
                            {cell.day}
                          </Text>
                        )}
                        {entry?.hasText ? (
                          <View style={[styles.written, { backgroundColor: colors.brand, borderColor: colors.panel }]} />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
              {rangeQuery.isLoading ? <ActivityIndicator color={colors.brand} /> : null}
            </View>
          </DiaryCard>
        </SplitColumn>
        <SplitColumn wide={layout.isWide}>
          <DiaryCard title={t('diary.month.climate')}>
            {marked.length === 0 ? (
              <Text style={[styles.text, { color: colors.muted }]}>{t('diary.month.empty')}</Text>
            ) : (
              <>
                <Text style={[styles.text, { color: colors.muted }]}>
                  {t('diary.month.brightLine', {
                    bright: marked.filter((day) => (day.mood ?? 0) >= 4).length,
                    total: marked.length,
                  })}
                </Text>
                <View style={[styles.strip, { backgroundColor: `${colors.ink}0d` }]}>
                  {counts.map(({ value, key, count }) =>
                    count > 0 ? (
                      <View key={key} style={{ backgroundColor: moodColor(value, theme), flex: count }} />
                    ) : null,
                  )}
                </View>
              </>
            )}
            <View style={styles.counts}>
              {counts.map(({ value, key, label, Icon, count }) => (
                <View key={key} style={styles.count}>
                  <View style={[styles.countIcon, { backgroundColor: moodSoft(value, theme) }]}>
                    <Icon color={moodColor(value, theme)} size={17} strokeWidth={1.9} />
                  </View>
                  <Text style={[styles.countLabel, { color: colors.muted }]}>{t(`diary.weather.${label}`)}</Text>
                  <Text style={[styles.countValue, { color: colors.ink }]}>{count}</Text>
                </View>
              ))}
            </View>
            {energyAvg !== null ? (
              <Text style={[styles.text, { color: colors.muted }]}>
                {t('diary.month.energyAvg', {
                  value: energyAvg.toLocaleString(language, { maximumFractionDigits: 1 }),
                })}
              </Text>
            ) : null}
          </DiaryCard>
        </SplitColumn>
      </SplitRow>
    </SectionScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, padding: 20, paddingBottom: 40 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  headCopy: { flex: 1, gap: 3 },
  title: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: -0.4 },
  text: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19 },
  arrow: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  month: { alignSelf: 'center', gap: 6, maxWidth: 480, width: '100%' },
  week: { flexDirection: 'row', gap: 6 },
  weekday: { flex: 1, fontFamily: fonts.medium, fontSize: 11.5, textAlign: 'center' },
  day: {
    alignItems: 'center',
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 1.5,
    flex: 1,
    justifyContent: 'center',
  },
  dayText: { fontFamily: fonts.semibold, fontSize: 13 },
  written: { borderRadius: 5, borderWidth: 1.5, height: 9, position: 'absolute', right: 1, top: 1, width: 9 },
  strip: { borderRadius: 999, flexDirection: 'row', height: 12, overflow: 'hidden' },
  counts: { gap: 8 },
  count: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  countIcon: { alignItems: 'center', borderRadius: 999, height: 32, justifyContent: 'center', width: 32 },
  countLabel: { flex: 1, fontFamily: fonts.regular, fontSize: 14 },
  countValue: { fontFamily: fonts.semibold, fontSize: 14.5 },
});
