import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { PullRefreshControl } from '../../components/PullRefreshControl';
import { SectionScrollView } from '../../components/SectionScrollView';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../api/client';
import { ReminderCard } from '../../components/ReminderCard';
import { AppButton, ChoiceChip } from '../../components/ui';
import type { AppLanguage } from '../../i18n';
import { formatDate } from '../../utils/date';
import {
  useCompleteReminder,
  useOverdueReminders,
  useSkipReminder,
  useTodayReminders,
  useUpcomingReminders,
} from '../../features/reminders/useReminders';
import { useRefreshOnFocus } from '../../features/sync/useRefreshOnFocus';
import { useTheme } from '../../features/theme/useTheme';
import type { ReviewStackParamList } from '../../navigation/types';
import type { Reminder } from '../../types/reminder';
import { fonts } from '../../config/fonts';
import { TourTarget, useTourTarget } from '../../features/aiSetup/TourTarget';

const UPCOMING_PREVIEW = 3;

/** Upcoming reviews as one-line rows: the title and the day it comes back. */
function UpcomingList({ reminders, onOpenMaterial }: { reminders: Reminder[]; onOpenMaterial: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const shown = expanded ? reminders : reminders.slice(0, UPCOMING_PREVIEW);
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.ink }]}>
        {t('review.upcoming')} <Text style={[styles.count, { color: colors.muted }]}>({reminders.length})</Text>
      </Text>
      <View style={[styles.rows, { backgroundColor: colors.panel, borderColor: colors.line }]}>
        {shown.map((reminder, index) => (
          <Pressable
            key={reminder.id}
            accessibilityRole="button"
            onPress={() => onOpenMaterial(reminder.material.id)}
            style={({ pressed }) => [
              styles.row,
              index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Text style={[styles.rowTitle, { color: colors.ink }]} numberOfLines={1}>
              {reminder.material.title}
            </Text>
            <Text style={[styles.rowDate, { color: colors.muted }]}>{formatDate(reminder.scheduledAt, language)}</Text>
          </Pressable>
        ))}
      </View>
      {reminders.length > UPCOMING_PREVIEW ? (
        <AppButton
          variant="link"
          label={expanded ? t('review.showLess') : t('review.showAll', { count: reminders.length })}
          onPress={() => setExpanded((value) => !value)}
        />
      ) : null}
    </View>
  );
}

export function ReviewInboxScreen() {
  const { t } = useTranslation();
  useRefreshOnFocus('reminders');
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<ReviewStackParamList>>();
  const overdueQuery = useOverdueReminders();
  const todayQuery = useTodayReminders();
  const upcomingQuery = useUpcomingReminders();
  const completeReminder = useCompleteReminder();
  const skipReminder = useSkipReminder();

  const [pendingId, setPendingId] = useState<string | null>(null);
  const [action, setAction] = useState<'complete' | 'skip' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loading = overdueQuery.isLoading || todayQuery.isLoading || upcomingQuery.isLoading;
  const refreshing =
    overdueQuery.isRefetching || todayQuery.isRefetching || upcomingQuery.isRefetching;
  const queryError = overdueQuery.isError || todayQuery.isError || upcomingQuery.isError;
  // Overdue first, then today: one list of what to review now.
  const dueNow = [...(overdueQuery.data ?? []), ...(todayQuery.data ?? [])];
  const upcoming = upcomingQuery.data ?? [];
  const nothingAtAll = !loading && !queryError && dueNow.length === 0 && upcoming.length === 0;

  const onRefresh = () => {
    void overdueQuery.refetch();
    void todayQuery.refetch();
    void upcomingQuery.refetch();
  };

  const resolve = async (id: string, kind: 'complete' | 'skip') => {
    setPendingId(id);
    setAction(kind);
    setError(null);
    setMessage(null);
    try {
      if (kind === 'complete') {
        await completeReminder.mutateAsync(id);
        setMessage(t('review.successCompleted'));
      } else {
        await skipReminder.mutateAsync(id);
        setMessage(t('review.successSkipped'));
      }
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.code === 'REMINDER_NOT_DUE'
          ? t('review.notDue')
          : t('auth.errors.generic'),
      );
    } finally {
      setPendingId(null);
      setAction(null);
    }
  };

  const openMaterial = (id: string) => navigation.navigate('MaterialDetail', { id });
  // AI setup tour: the materials/calendar links and the list.
  const tabsTarget = useTourTarget('review-tabs');
  const listTarget = useTourTarget('review-list');

  if (loading && !overdueQuery.data && !todayQuery.data) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
        <View style={styles.centered}>
          <ActivityIndicator color={colors.brand} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      <SectionScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        refreshControl={
          <PullRefreshControl busy={refreshing && !loading} onRefresh={onRefresh} tintColor={colors.brand} />
        }
      >
        <Text style={[styles.title, { color: colors.ink }]}>{t('review.title')}</Text>

        {/* One action, two quiet links: what a new person needs and nothing more. */}
        <TourTarget id="review-add">
          <AppButton icon="add" label={t('materials.create')} onPress={() => navigation.navigate('MaterialCreate')} />
        </TourTarget>
        <View style={styles.shortcuts} ref={tabsTarget} collapsable={false}>
          <ChoiceChip icon="library-outline" label={t('materials.title')} selected={false} onPress={() => navigation.navigate('Materials')} />
          <ChoiceChip icon="calendar-outline" label={t('calendar.title')} selected={false} onPress={() => navigation.navigate('ReviewCalendar')} />
        </View>

        {message ? <Text style={[styles.success, { color: colors.brand }]}>{message}</Text> : null}
        {error || queryError ? (
          <Text style={[styles.error, { color: colors.danger }]}>{error ?? t('auth.errors.generic')}</Text>
        ) : null}

        {nothingAtAll ? (
          <View
            ref={listTarget}
            collapsable={false}
            style={[styles.empty, { backgroundColor: colors.panel, borderColor: colors.line }]}
          >
            <Text style={[styles.emptyTitle, { color: colors.ink }]}>{t('review.howTitle')}</Text>
            <Text style={[styles.emptyBody, { color: colors.muted }]}>{t('review.howBody')}</Text>
          </View>
        ) : (
          <View style={styles.section} ref={listTarget} collapsable={false}>
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>
              {t('review.dueNow')} <Text style={[styles.count, { color: colors.muted }]}>({dueNow.length})</Text>
            </Text>
            {dueNow.length === 0 ? (
              <View style={[styles.empty, { backgroundColor: colors.panel, borderColor: colors.line }]}>
                <Text style={[styles.emptyTitle, { color: colors.ink }]}>{t('review.allDoneTitle')}</Text>
                <Text style={[styles.emptyBody, { color: colors.muted }]}>{t('review.allDoneBody')}</Text>
              </View>
            ) : (
              dueNow.map((reminder) => (
                <ReminderCard
                  key={reminder.id}
                  reminder={reminder}
                  actionsDisabled={completeReminder.isPending || skipReminder.isPending}
                  isCompleting={completeReminder.isPending && pendingId === reminder.id && action === 'complete'}
                  isSkipping={skipReminder.isPending && pendingId === reminder.id && action === 'skip'}
                  onComplete={(id) => void resolve(id, 'complete')}
                  onSkip={(id) => void resolve(id, 'skip')}
                  onOpenMaterial={openMaterial}
                />
              ))
            )}
          </View>
        )}

        {upcoming.length > 0 ? <UpcomingList reminders={upcoming} onOpenMaterial={openMaterial} /> : null}
      </SectionScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  centered: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  content: { gap: 12, padding: 20, paddingBottom: 40 },
  title: { fontSize: 24, fontFamily: fonts.display },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  success: { fontFamily: fonts.regular, fontSize: 14 },
  error: { fontFamily: fonts.regular, fontSize: 14 },
  section: { gap: 10, marginTop: 8 },
  sectionTitle: { fontSize: 18, fontFamily: fonts.bold },
  count: { fontSize: 14, fontFamily: fonts.medium },
  empty: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  emptyTitle: { fontSize: 15, fontFamily: fonts.semibold },
  emptyBody: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, marginTop: 4 },
  rows: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  rowTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 15 },
  rowDate: { fontFamily: fonts.regular, fontSize: 13 },
});
