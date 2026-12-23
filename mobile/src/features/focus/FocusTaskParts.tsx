import Play from 'lucide-react-native/icons/play';
import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
import { Alert, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { fonts } from '../../config/fonts';
import type { DailyTask } from '../../types/dailyTask';
import { hoursLabel } from '../diary/format';
import { useUpdateTask } from '../tasks/useDailyTasks';
import { useTheme } from '../theme/useTheme';
import { useFocusTimer } from './focusContext';

/** "Start" on a task row; for the task in work it opens the timer. */
export function FocusButton({ task, disabled }: { task: DailyTask; disabled?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const timer = useFocusTimer();
  if (!timer || task.completed) return null;
  const active = timer.focus?.taskId === task.id;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t(active ? 'focus.open' : 'focus.start')}: ${task.title}`}
      disabled={disabled}
      hitSlop={6}
      onPress={() => timer.begin(task)}
      style={({ pressed }) => [
        styles.play,
        { backgroundColor: active ? colors.brand : `${colors.brand}${pressed ? '40' : '1f'}` },
      ]}
    >
      <Play
        color={active ? colors.onBrand : colors.brand}
        fill={active ? colors.onBrand : colors.brand}
        size={14}
        style={styles.playIcon}
      />
    </Pressable>
  );
}

/** Time worked before the plan, "8 / 15 min". A press offers to clear it. Nothing before a full minute. */
export function TaskTime({ task, style }: { task: DailyTask; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const timer = useFocusTimer();
  const update = useUpdateTask();
  const worked = Math.round((task.spentSeconds ?? 0) / 60);
  if (worked < 1) return null;
  const plan = hoursLabel(task.minutes, t);
  const time = hoursLabel(worked, t);
  // The running timer is still counting: it is stopped first.
  const running = timer?.focus?.taskId === task.id;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('focus.tracked', { time, plan })}${running ? '' : `. ${t('focus.clear.title')}`}`}
      disabled={running || update.isPending}
      hitSlop={6}
      onPress={() =>
        Alert.alert(t('focus.clear.title'), t('focus.clear.body', { time }), [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('focus.clear.yes'),
            style: 'destructive',
            onPress: () =>
              update.mutate(
                { id: task.id, payload: { clearTime: true } },
                { onError: () => Alert.alert(t('focus.error')) },
              ),
          },
        ])
      }
      style={({ pressed }) => [
        styles.time,
        { opacity: update.isPending || pressed ? 0.5 : 1 },
        style,
      ]}
    >
      <Text style={[styles.timeText, { color: colors.muted }]}>
        <Text style={{ color: colors.brand, fontFamily: fonts.bold }}>
          {worked < 60 && task.minutes < 60 ? worked : time}
        </Text>
        {` / ${plan}`}
      </Text>
      {running ? null : <RotateCcw color={colors.muted} size={12} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  play: { alignItems: 'center', borderRadius: 18, height: 36, justifyContent: 'center', width: 36 },
  playIcon: { marginLeft: 2 },
  time: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: 6,
    minHeight: 30,
  },
  timeText: { fontFamily: fonts.medium, fontSize: 13 },
});
