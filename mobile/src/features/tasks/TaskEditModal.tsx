import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../components/AppIcon';
import { SheetModal } from '../../components/SheetModal';
import { AppButton, ChoiceChip } from '../../components/ui';
import { mapAuthError } from '../auth/mapAuthError';
import { useTheme } from '../theme/useTheme';
import type { DailyTask } from '../../types/dailyTask';
import { fonts } from '../../config/fonts';
import { useTaskToHabit } from './useDailyTasks';

type TaskEditModalProps = {
  /** The task being edited; null keeps the sheet closed. */
  task: DailyTask | null;
  loading?: boolean;
  error?: string | null;
  onClose: () => void;
  onSave: (values: { title: string; minutes: number }) => void;
  /** The task became a habit and left the list. */
  onMadeHabit: () => void;
};

/** Rename a task or change its minutes in a sheet over the list, instead of the add form far below. */
export function TaskEditModal({ task, loading = false, error, onClose, onSave, onMadeHabit }: TaskEditModalProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const toHabit = useTaskToHabit();
  const [habitOpen, setHabitOpen] = useState(false);
  const [timesPerWeek, setTimesPerWeek] = useState(7);

  // Load the task's values each time a (different) task is opened (adjusted during render).
  const [openedId, setOpenedId] = useState<string | null>(null);
  const taskId = task?.id ?? null;
  if (taskId !== openedId) {
    setOpenedId(taskId);
    if (task) {
      setTitle(task.title);
      setMinutes(String(task.minutes));
      setLocalError(null);
      setHabitOpen(false);
      setTimesPerWeek(7);
    }
  }

  const submit = () => {
    const mins = Number(minutes);
    if (!title.trim()) {
      setLocalError(t('tasks.errors.title'));
      return;
    }
    if (!Number.isFinite(mins) || mins < 1) {
      setLocalError(t('tasks.errors.minutes'));
      return;
    }
    setLocalError(null);
    onSave({ title: title.trim(), minutes: Math.round(mins) });
  };

  const makeHabit = async () => {
    if (!task) return;
    setLocalError(null);
    try {
      await toHabit.mutateAsync({ id: task.id, timesPerWeek });
      onMadeHabit();
    } catch (caught) {
      setLocalError(mapAuthError(caught, t));
    }
  };

  const busy = loading || toHabit.isPending;
  const inputStyle = [styles.input, { backgroundColor: colors.bg, borderColor: colors.line, color: colors.ink }];
  const shownError = localError ?? error;

  return (
    <SheetModal
      visible={task !== null}
      title={t('tasks.edit')}
      onClose={onClose}
      footer={
        <>
          <AppButton label={t('common.save')} loading={loading} disabled={busy} onPress={submit} />
          <AppButton variant="secondary" label={t('common.cancel')} disabled={busy} onPress={onClose} />
        </>
      }
    >
      <Text style={[styles.label, { color: colors.ink }]}>{t('tasks.fields.title')}</Text>
      <TextInput
        autoFocus
        value={title}
        onChangeText={setTitle}
        onSubmitEditing={submit}
        returnKeyType="done"
        placeholder={t('tasks.fields.titlePlaceholder')}
        placeholderTextColor={colors.muted}
        style={inputStyle}
      />
      <Text style={[styles.label, { color: colors.ink }]}>{t('tasks.fields.minutes')}</Text>
      <TextInput
        keyboardType="number-pad"
        value={minutes}
        onChangeText={setMinutes}
        style={inputStyle}
      />
      {habitOpen ? (
        <View style={[styles.habit, { backgroundColor: `${colors.brand}12`, borderColor: `${colors.brand}40` }]}>
          <Text style={[styles.habitText, { color: colors.ink }]}>{t('tasks.toHabit.text')}</Text>
          <View style={styles.chips}>
            {[7, 6, 5, 4, 3, 2, 1].map((count) => (
              <ChoiceChip
                key={count}
                label={count === 7 ? t('aiSetup.review.everyDay') : t('aiSetup.review.timesPerWeek', { count })}
                selected={timesPerWeek === count}
                disabled={busy}
                onPress={() => setTimesPerWeek(count)}
              />
            ))}
          </View>
          <AppButton
            size="small"
            variant="secondary"
            label={t('tasks.toHabit.confirm')}
            loading={toHabit.isPending}
            disabled={busy}
            onPress={() => void makeHabit()}
          />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => {
            Keyboard.dismiss();
            setHabitOpen(true);
          }}
          style={({ pressed }) => [styles.habitLink, pressed && { opacity: 0.6 }]}
        >
          <AppIcon name="repeat-outline" size={18} color={colors.brand} />
          <Text style={[styles.habitLinkText, { color: colors.brand }]}>{t('tasks.toHabit.action')}</Text>
        </Pressable>
      )}
      {shownError ? <Text style={[styles.error, { color: colors.danger }]}>{shownError}</Text> : null}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  habit: { borderRadius: 16, borderWidth: 1, gap: 12, padding: 14 },
  habitText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  habitLink: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: 8, minHeight: 44 },
  habitLinkText: { fontFamily: fonts.semibold, fontSize: 15 },
  label: { fontSize: 14, fontFamily: fonts.semibold },
  error: { fontFamily: fonts.regular, fontSize: 14 },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 15,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
