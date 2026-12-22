import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { PullRefreshControl } from '../../components/PullRefreshControl';
import { SplitColumn, SplitRow } from '../../components/ResponsiveGrid';
import { SectionScrollView } from '../../components/SectionScrollView';
import { WIDE_CONTENT_MAX_WIDTH, useLayout } from '../../components/layout';
import { fonts } from '../../config/fonts';
import { DiaryTabs } from '../../features/diary/DiaryTabs';
import { LoadEnergyChart } from '../../features/diary/LoadEnergyChart';
import { OverloadCard } from '../../features/diary/OverloadCard';
import { useDiaryInsights } from '../../features/diary/useDiary';
import { WeekSummaryCard } from '../../features/diary/WeekSummaryCard';
import { YearWeatherMap } from '../../features/diary/YearWeatherMap';
import { usePullToRefresh } from '../../features/sync/usePullToRefresh';
import { useRefreshOnFocus } from '../../features/sync/useRefreshOnFocus';
import { useTheme } from '../../features/theme/useTheme';
import { useAccountToday } from '../../features/time/useAccountToday';
import type { MoreStackParamList } from '../../navigation/types';

/** Where the user is heading: load and energy, last week, and a year of inner weather. */
export function DiaryStatsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const layout = useLayout();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { today } = useAccountToday();
  const insightsQuery = useDiaryInsights();
  const { data } = insightsQuery;
  const pull = usePullToRefresh(insightsQuery);
  useRefreshOnFocus('diary');
  const openDay = (date: string) => navigation.push('Diary', { date });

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
      <DiaryTabs active="DiaryStats" />
      <View style={styles.head}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
          {t('diary.stats.title')}
        </Text>
        <Text style={[styles.text, { color: colors.muted }]}>{t('diary.stats.subtitle')}</Text>
      </View>
      {insightsQuery.isLoading ? <ActivityIndicator color={colors.brand} style={styles.loader} /> : null}
      {insightsQuery.isError && !data ? (
        <Text style={[styles.text, { color: colors.danger }]}>{t('diary.loadError')}</Text>
      ) : null}
      {data ? (
        <SplitRow wide={layout.isWide}>
          <SplitColumn wide={layout.isWide}>
            {data.overload ? <OverloadCard overload={data.overload} today={data.today} /> : null}
            <LoadEnergyChart days={data.days} normMinutes={data.normMinutes} />
          </SplitColumn>
          <SplitColumn wide={layout.isWide}>
            <WeekSummaryCard
              last={data.weeks.last}
              previous={data.weeks.previous}
              days={data.days}
              onOpenDay={openDay}
            />
          </SplitColumn>
        </SplitRow>
      ) : null}
      <YearWeatherMap today={today} onOpenDay={openDay} />
    </SectionScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, padding: 20, paddingBottom: 40 },
  head: { gap: 3 },
  title: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: -0.4 },
  text: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19 },
  loader: { marginTop: 24 },
});
