import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  type ScrollView,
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
import { AppIcon } from '../../components/AppIcon';
import { CardSheen } from '../../components/CardSheen';
import { AppButton } from '../../components/ui';
import type { AppLanguage } from '../../i18n';
import { formatDate, formatDayMonth, isoToDateKey } from '../../utils/date';
import { ReviewTabs } from '../../features/reminders/ReviewTabs';
import { ReviewTrail } from '../../features/reminders/ReviewTrail';
import { stepsFromReview } from '../../features/reminders/reviewTrailSteps';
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
/** More due reviews than this: one bar instead of a segment per review. */
const MAX_SEGMENTS = 20;

function ListTitle({ label, count }: { label: string; count: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.listTitle}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.ink }]}>
        {label}
      </Text>
      <View style={[styles.count, { backgroundColor: `${colors.brand}1a` }]}>
        <Text style={[styles.countText, { color: colors.muted }]}>{count}</Text>
      </View>
    </View>
  );
}

/** Reviews as rows: the day (upcoming only), the title, and where the material is on its path. */
function ReviewRows({
  reminders,
  withDay = false,
  disabled = false,
  onPress,
}: {
  reminders: Reminder[];
  withDay?: boolean;
  disabled?: boolean;
  onPress: (reminder: Reminder) => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  return (
    <View style={[styles.rows, { backgroundColor: colors.panel, borderColor: colors.line }]}>
      {reminders.map((reminder, index) => (
        <Pressable
          key={reminder.id}
          accessibilityRole="button"
          disabled={disabled}
          onPress={() => onPress(reminder)}
          style={({ pressed }) => [
            styles.row,
            index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
            pressed && { backgroundColor: `${colors.brand}0f` },
          ]}
        >
          {withDay ? (
            <Text style={[styles.rowDay, { color: colors.muted }]}>
              {formatDayMonth(isoToDateKey(reminder.scheduledAt), language)}
            </Text>
          ) : null}
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: colors.ink }]} numberOfLines={1}>
              {reminder.material.title}
            </Text>
            <Text style={[styles.rowMeta, { color: colors.muted }]} numberOfLines={1}>
              {reminder.material.category?.name ?? t('materials.fields.noCategory')}
            </Text>
          </View>
          <ReviewTrail
            steps={stepsFromReview(
              reminder.sequenceNumber,
              reminder.status === 'OVERDUE' || reminder.daysOverdue > 0,
            )}
          />
        </Pressable>
      ))}
    </View>
  );
}

/** Upcoming reviews: the first few, the rest on demand. */
function UpcomingList({ reminders, onOpenMaterial }: { reminders: Reminder[]; onOpenMaterial: (id: string) => void }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={styles.section}>
      <ListTitle label={t('review.upcoming')} count={reminders.length} />
      <ReviewRows
        withDay
        reminders={expanded ? reminders : reminders.slice(0, UPCOMING_PREVIEW)}
        onPress={(reminder) => onOpenMaterial(reminder.material.id)}
      />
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
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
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
  /** Picked from the queue; otherwise the first due review is in focus. */
  const [focusId, setFocusId] = useState<string | null>(null);
  /** Resolved in this visit: they leave the list at once and fill the progress line. */
  const [resolved, setResolved] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loading = overdueQuery.isLoading || todayQuery.isLoading || upcomingQuery.isLoading;
  const refreshing =
    overdueQuery.isRefetching || todayQuery.isRefetching || upcomingQuery.isRefetching;
  const queryError = overdueQuery.isError || todayQuery.isError || upcomingQuery.isError;
  // Overdue first, then today: one list of what to review now.
  const dueNow = [...(overdueQuery.data ?? []), ...(todayQuery.data ?? [])].filter(
    (reminder) => !resolved.includes(reminder.id),
  );
  const upcoming = upcomingQuery.data ?? [];
  const current = dueNow.find((reminder) => reminder.id === focusId) ?? dueNow[0];
  const queue = dueNow.filter((reminder) => reminder !== current);
  const total = resolved.length + dueNow.length;
  const nothingAtAll = total === 0 && upcoming.length === 0;
  const busy = completeReminder.isPending || skipReminder.isPending;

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
      setResolved((all) => [...all, id]);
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

  const scrollRef = useRef<ScrollView>(null);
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
        ref={scrollRef}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        refreshControl={
          <PullRefreshControl busy={refreshing && !loading} onRefresh={onRefresh} tintColor={colors.brand} />
        }
      >
        <View ref={tabsTarget} collapsable={false}>
          <ReviewTabs active="ReviewInbox" />
        </View>
        <Text style={[styles.title, { color: colors.ink }]}>{t('review.title')}</Text>
        {error || queryError ? (
          <Text style={[styles.error, { color: colors.danger }]}>{error ?? t('auth.errors.generic')}</Text>
        ) : null}

        <View style={styles.section} ref={listTarget} collapsable={false}>
          {current ? (
            <>
              <View
                accessible
                accessibilityLabel={`${t('review.dueNow')}: ${resolved.length} / ${total}`}
                style={styles.progress}
              >
                <View style={styles.segments}>
                  {total <= MAX_SEGMENTS ? (
                    Array.from({ length: total }, (_, index) => (
                      <View
                        key={index}
                        style={[
                          styles.segment,
                          { backgroundColor: index < resolved.length ? colors.brand : `${colors.brand}26` },
                        ]}
                      />
                    ))
                  ) : (
                    <View style={[styles.segment, { backgroundColor: `${colors.brand}26` }]}>
                      <View
                        style={[
                          styles.segmentFill,
                          { backgroundColor: colors.brand, width: `${(resolved.length / total) * 100}%` },
                        ]}
                      />
                    </View>
                  )}
                </View>
                <Text style={[styles.progressText, { color: colors.muted }]}>
                  {resolved.length} / {total}
                </Text>
              </View>
              <ReminderCard
                key={current.id}
                reminder={current}
                actionsDisabled={busy}
                isCompleting={completeReminder.isPending && pendingId === current.id && action === 'complete'}
                isSkipping={skipReminder.isPending && pendingId === current.id && action === 'skip'}
                onComplete={(id) => void resolve(id, 'complete')}
                onSkip={(id) => void resolve(id, 'skip')}
                onOpenMaterial={openMaterial}
              />
            </>
          ) : queryError ? null : (
            <View style={[styles.empty, { backgroundColor: colors.panel, borderColor: colors.line }]}>
              <CardSheen radius={28} />
              {nothingAtAll ? (
                <ReviewTrail size="lg" steps={stepsFromReview(1)} />
              ) : (
                <View style={[styles.doneMark, { backgroundColor: colors.brand }]}>
                  <AppIcon name="checkmark" size={32} color={colors.onBrand} />
                </View>
              )}
              <Text style={[styles.emptyTitle, { color: colors.ink }]}>
                {t(nothingAtAll ? 'review.howTitle' : 'review.allDoneTitle')}
              </Text>
              <Text style={[styles.emptyBody, { color: colors.muted }]}>
                {t(nothingAtAll ? 'review.howBody' : 'review.allDoneBody')}
              </Text>
              {upcoming[0] ? (
                <View style={[styles.nextPill, { borderColor: colors.line }]}>
                  <Text style={[styles.nextText, { color: colors.muted }]}>
                    {t('materials.nextReview')}:{' '}
                    <Text style={[styles.nextDate, { color: colors.ink }]}>
                      {formatDate(upcoming[0].scheduledAt, language)}
                    </Text>
                  </Text>
                </View>
              ) : null}
            </View>
          )}
          {message ? (
            <View style={styles.note}>
              <AppIcon name="checkmark" size={16} color={colors.brand} />
              <Text style={[styles.noteText, { color: colors.muted }]}>{message}</Text>
            </View>
          ) : null}
        </View>

        <TourTarget id="review-add">
          <AppButton
            variant={current ? 'secondary' : 'primary'}
            icon="add"
            label={t('materials.create')}
            onPress={() => navigation.navigate('MaterialCreate')}
          />
        </TourTarget>

        {queue.length > 0 ? (
          <View style={styles.section}>
            <ListTitle label={t('review.queue')} count={queue.length} />
            <ReviewRows
              reminders={queue}
              disabled={busy}
              onPress={(reminder) => {
                setFocusId(reminder.id);
                scrollRef.current?.scrollTo({ y: 0, animated: true });
              }}
            />
          </View>
        ) : null}

        {upcoming.length > 0 ? <UpcomingList reminders={upcoming} onOpenMaterial={openMaterial} /> : null}
      </SectionScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  centered: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  content: { gap: 16, padding: 20, paddingBottom: 40 },
  title: { fontFamily: fonts.display, fontSize: 24, letterSpacing: -0.3 },
  error: { fontFamily: fonts.regular, fontSize: 14 },
  section: { gap: 12 },
  progress: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  segments: { flex: 1, flexDirection: 'row', gap: 4 },
  segment: { borderRadius: 2, flex: 1, height: 4, overflow: 'hidden' },
  segmentFill: { borderRadius: 2, height: 4 },
  progressText: { fontFamily: fonts.semibold, fontSize: 13.5 },
  empty: {
    alignItems: 'center',
    borderRadius: 28,
    borderWidth: 1,
    gap: 10,
    overflow: 'hidden',
    paddingHorizontal: 20,
    paddingVertical: 34,
  },
  doneMark: { alignItems: 'center', borderRadius: 999, height: 64, justifyContent: 'center', width: 64 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 22, letterSpacing: -0.3, marginTop: 10, textAlign: 'center' },
  emptyBody: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 21, maxWidth: 420, textAlign: 'center' },
  nextPill: { borderRadius: 999, borderWidth: 1, marginTop: 8, paddingHorizontal: 16, paddingVertical: 8 },
  nextText: { fontFamily: fonts.regular, fontSize: 13.5, textAlign: 'center' },
  nextDate: { fontFamily: fonts.semibold },
  note: { alignItems: 'flex-start', flexDirection: 'row', gap: 8, paddingHorizontal: 4 },
  noteText: { flex: 1, fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19 },
  listTitle: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 17 },
  count: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2 },
  countText: { fontFamily: fonts.semibold, fontSize: 12.5 },
  rows: { borderRadius: 24, borderWidth: 1, overflow: 'hidden' },
  row: { alignItems: 'center', flexDirection: 'row', gap: 12, minHeight: 64, paddingHorizontal: 16, paddingVertical: 11 },
  rowDay: { fontFamily: fonts.semibold, fontSize: 12.5, width: 58 },
  rowText: { flex: 1, gap: 2, minWidth: 0 },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 15 },
  rowMeta: { fontFamily: fonts.regular, fontSize: 12.5 },
});
