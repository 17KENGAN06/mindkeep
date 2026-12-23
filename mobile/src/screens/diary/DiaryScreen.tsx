import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../components/AppIcon';
import { PullRefreshControl } from '../../components/PullRefreshControl';
import { SplitColumn, SplitRow } from '../../components/ResponsiveGrid';
import { SectionScrollView } from '../../components/SectionScrollView';
import { WIDE_CONTENT_MAX_WIDTH, useLayout } from '../../components/layout';
import { AppButton } from '../../components/ui';
import { fonts } from '../../config/fonts';
import { TourTarget } from '../../features/aiSetup/TourTarget';
import { DaySummaryCard } from '../../features/diary/DaySummaryCard';
import { DiaryCard } from '../../features/diary/DiaryCard';
import { DeviceReminderCard } from '../../features/notifications/DeviceReminder';
import { DiaryTabs } from '../../features/diary/DiaryTabs';
import { DiaryWriting } from '../../features/diary/DiaryWriting';
import { OverloadNotice } from '../../features/diary/OverloadCard';
import { EnergyBars, LoadPicker, SleepStepper, TagPicker } from '../../features/diary/StateControls';
import { useDiaryDay, useSaveDiaryDay } from '../../features/diary/useDiary';
import { weatherFor } from '../../features/diary/weather';
import { WeatherOrb, WeatherPicker } from '../../features/diary/WeatherPicker';
import { usePullToRefresh } from '../../features/sync/usePullToRefresh';
import { useRefreshOnFocus } from '../../features/sync/useRefreshOnFocus';
import { useTheme } from '../../features/theme/useTheme';
import { useAccountToday, useTodayRollover } from '../../features/time/useAccountToday';
import type { AppLanguage } from '../../i18n';
import type { MoreStackParamList } from '../../navigation/types';
import type { DiaryDayPayload } from '../../types/diary';
import { formatDateLong, shiftDateKey, weekdayLong } from '../../utils/date';

/** One diary page: the day's inner weather, what got done, and the day in the user's words. */
export function DiaryScreen({ route }: NativeStackScreenProps<MoreStackParamList, 'Diary'>) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const layout = useLayout();
  const { today } = useAccountToday();
  const asked = route.params?.date;
  const askedAt = route.params?.at;
  const [picked, setPicked] = useState(asked ?? today);
  const date = picked <= today ? picked : today;
  const isToday = date === today;
  useRefreshOnFocus('diary');

  // A reminder or a calendar tap opens this day even when the page is already there.
  useEffect(() => {
    if (asked) setPicked(asked);
  }, [asked, askedAt]);
  // Left open over midnight on "today": move on to the new day.
  useTodayRollover(today, (previous, next) => {
    setPicked((current) => (current === previous ? next : current));
  });

  const dayQuery = useDiaryDay(date);
  const { data } = dayQuery;
  const save = useSaveDiaryDay();
  const day = data?.day ?? null;
  const pull = usePullToRefresh(dayQuery);
  const mark = (payload: DiaryDayPayload) => save.mutate({ date, payload });
  const weather = weatherFor(day?.mood, date);
  const failed = save.isError && !save.isPending;

  const arrow = (label: string, icon: 'chevron-back' | 'chevron-forward', delta: number, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => setPicked(shiftDateKey(date, delta))}
      style={({ pressed }) => [
        styles.arrow,
        { borderColor: pressed ? colors.brand : colors.line },
        disabled && { opacity: 0.4 },
      ]}
    >
      <AppIcon name={icon} color={colors.ink} size={20} />
    </Pressable>
  );

  return (
    <SectionScrollView
      maxContentWidth={layout.isWide ? WIDE_CONTENT_MAX_WIDTH : undefined}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
      refreshControl={
        <PullRefreshControl
          busy={pull.refreshing}
          onRefresh={() => void pull.onRefresh()}
          tintColor={colors.brand}
        />
      }
    >
      <DiaryTabs active="Diary" />

      <View style={styles.head}>
        <View style={styles.headCopy}>
          <Text style={[styles.weekday, { color: colors.muted }]}>{weekdayLong(date, language)}</Text>
          <Text
            accessibilityRole="header"
            style={[styles.date, { color: colors.ink }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {isToday ? t('diary.today') : formatDateLong(date, language)}
          </Text>
        </View>
        {isToday ? null : (
          <AppButton size="small" variant="secondary" label={t('diary.toToday')} onPress={() => setPicked(today)} />
        )}
        {arrow(t('diary.prevDay'), 'chevron-back', -1)}
        {arrow(t('diary.nextDay'), 'chevron-forward', 1, isToday)}
      </View>

      {dayQuery.isLoading ? <ActivityIndicator color={colors.brand} style={styles.loader} /> : null}
      {dayQuery.isError && !data ? (
        <Text style={[styles.text, { color: colors.danger }]}>{t('diary.loadError')}</Text>
      ) : null}

      {data ? (
        <SplitRow wide={layout.isWide}>
          <SplitColumn wide={layout.isWide}>
            <DiaryCard>
              <TourTarget id="diary-weather" style={styles.group}>
                <View style={styles.weather}>
                  <WeatherOrb mood={day?.mood ?? null} date={date} />
                  <View style={styles.headCopy}>
                    <Text style={[styles.question, { color: colors.ink }]}>
                      {weather ? t(`diary.weather.${weather.label}`) : t('diary.weather.question')}
                    </Text>
                    <Text style={[styles.text, { color: colors.muted }]}>
                      {weather ? t(`diary.weather.${weather.key}Line`) : t('diary.weather.hint')}
                    </Text>
                  </View>
                </View>
                <WeatherPicker value={day?.mood ?? null} date={date} onChange={(mood) => mark({ mood })} />
              </TourTarget>
              <TourTarget id="diary-state" style={styles.group}>
                <EnergyBars
                  value={day?.energy ?? null}
                  mood={day?.mood ?? null}
                  onChange={(energy) => mark({ energy })}
                />
                <SleepStepper value={day?.sleepHours ?? null} onChange={(sleepHours) => mark({ sleepHours })} />
                <LoadPicker value={day?.load ?? null} onChange={(load) => mark({ load })} />
                <TagPicker value={day?.tags ?? []} onChange={(tags) => mark({ tags })} />
              </TourTarget>
              {failed ? (
                <Text accessibilityRole="alert" style={[styles.text, { color: colors.danger }]}>
                  {t('diary.saveError')}
                </Text>
              ) : null}
            </DiaryCard>

            <TourTarget id="diary-writing">
              <DiaryWriting
                key={date}
                date={date}
                initial={{
                  text: day?.text ?? '',
                  wins: day?.wins ?? '',
                  blockers: day?.blockers ?? '',
                  tomorrow: day?.tomorrow ?? '',
                }}
                onSave={(saveDate, payload) => save.mutateAsync({ date: saveDate, payload })}
                saving={save.isPending}
                failed={failed}
              />
            </TourTarget>
          </SplitColumn>
          <SplitColumn wide={layout.isWide}>
            {isToday ? <OverloadNotice /> : null}
            <TourTarget id="diary-summary">
              <DaySummaryCard summary={data.summary} date={date} />
            </TourTarget>
            {isToday ? <DeviceReminderCard kind="diary" /> : null}
          </SplitColumn>
        </SplitRow>
      ) : null}
    </SectionScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, padding: 20, paddingBottom: 40 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  headCopy: { flex: 1, gap: 3 },
  weekday: { fontFamily: fonts.medium, fontSize: 13 },
  date: { fontFamily: fonts.bold, fontSize: 24, letterSpacing: -0.4 },
  arrow: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  loader: { marginTop: 24 },
  group: { gap: 16 },
  weather: { alignItems: 'center', flexDirection: 'row', gap: 14 },
  question: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 23 },
  text: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19 },
});
