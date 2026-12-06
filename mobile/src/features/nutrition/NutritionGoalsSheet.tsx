import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon, type AppIconName } from '../../components/AppIcon';
import { SheetModal } from '../../components/SheetModal';
import { AppButton } from '../../components/ui';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import type { NutritionSettings } from '../../types/nutrition';

export type GoalsPatch = {
  calorieGoal?: number;
  waterGoal?: number;
  stepsGoal?: number;
  weightGoal?: number | null;
};

type Draft = { calories: string; water: string; steps: string; weight: string };

function formatKg(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1);
}

function draftFrom(settings: NutritionSettings | undefined): Draft {
  return {
    calories: settings ? String(settings.calorieGoal) : '',
    water: settings ? String(settings.waterGoal) : '',
    steps: settings ? String(settings.stepsGoal ?? 10000) : '',
    weight: settings?.weightGoal == null ? '' : formatKg(settings.weightGoal),
  };
}

type Props = {
  visible: boolean;
  settings: NutritionSettings | undefined;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (patch: GoalsPatch) => void;
  /** Opens the calorie calculator (sex, age, height, activity). */
  onOpenHelper: () => void;
};

/**
 * All daily goals in one place. They are set once and changed rarely, so they live here instead
 * of as inputs inside every card.
 */
export function NutritionGoalsSheet({ visible, settings, saving, error, onClose, onSave, onOpenHelper }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [draft, setDraft] = useState<Draft>(() => draftFrom(settings));
  const [localError, setLocalError] = useState<string | null>(null);

  // Start from the saved goals each time the sheet opens (not on background refetches).
  const wasVisible = useRef(false);
  useEffect(() => {
    const opened = visible && !wasVisible.current;
    wasVisible.current = visible;
    if (!opened) return;
    setDraft(draftFrom(settings));
    setLocalError(null);
  }, [visible, settings]);

  const onSubmit = () => {
    const calories = Number(draft.calories);
    const water = Number(draft.water);
    const steps = Number(draft.steps.replace(/\s/g, ''));
    const weightText = draft.weight.trim().replace(',', '.');
    const weight = weightText === '' ? null : Number(weightText);
    if (!Number.isFinite(calories) || calories < 500 || calories > 10000) {
      setLocalError(t('fuel.errors.calorieGoal'));
      return;
    }
    if (!Number.isFinite(water) || water < 1 || water > 20) {
      setLocalError(t('fuel.errors.waterGoal'));
      return;
    }
    if (!Number.isFinite(steps) || steps < 1000 || steps > 100000) {
      setLocalError(t('fuel.errors.stepsGoal'));
      return;
    }
    if (weight !== null && (!Number.isFinite(weight) || weight < 20 || weight > 400)) {
      setLocalError(t('fuel.errors.weightGoal'));
      return;
    }
    setLocalError(null);
    onSave({
      calorieGoal: Math.round(calories),
      waterGoal: Math.round(water),
      stepsGoal: Math.round(steps),
      weightGoal: weight === null ? null : Math.round(weight * 10) / 10,
    });
  };

  const field = (
    key: keyof Draft,
    icon: AppIconName,
    label: string,
    unit: string,
    keyboard: 'number-pad' | 'decimal-pad',
  ) => (
    <View style={styles.field}>
      <View style={[styles.fieldIcon, { backgroundColor: `${colors.brand}1f` }]}>
        <AppIcon name={icon} size={18} color={colors.brand} />
      </View>
      <View style={styles.fieldCopy}>
        <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
        <View style={styles.inputRow}>
          <TextInput
            keyboardType={keyboard}
            value={draft[key]}
            onChangeText={(value) => setDraft((current) => ({ ...current, [key]: value }))}
            style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.line, color: colors.ink }]}
          />
          <Text style={[styles.unit, { color: colors.muted }]}>{unit}</Text>
        </View>
      </View>
    </View>
  );

  const shownError = localError ?? error;

  return (
    <SheetModal
      visible={visible}
      title={t('fuel.goalsTitle')}
      subtitle={t('fuel.goalsSubtitle')}
      onClose={onClose}
      footer={<AppButton label={t('fuel.goalsSave')} loading={saving} onPress={onSubmit} />}
    >
      <View style={styles.body}>
        {field('calories', 'flame-outline', t('fuel.calorieGoal'), t('fuel.kcal'), 'number-pad')}
        <AppButton variant="secondary" icon="sparkles-outline" label={t('fuel.helper.open')} onPress={onOpenHelper} />
        <Text style={[styles.hint, { color: colors.muted }]}>{t('fuel.helper.openHint')}</Text>
        {field('water', 'water-outline', t('fuel.waterGoal'), t('fuel.glasses'), 'number-pad')}
        {field('steps', 'footsteps-outline', t('fuel.stepsGoal'), '', 'number-pad')}
        {field('weight', 'scale-outline', t('fuel.weightGoal'), t('fuel.kg'), 'decimal-pad')}
        <Text style={[styles.hint, { color: colors.muted }]}>{t('fuel.goalsWeightOptional')}</Text>
        {shownError ? <Text style={[styles.error, { color: colors.danger }]}>{shownError}</Text> : null}
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  body: { gap: 14 },
  field: { alignItems: 'flex-start', flexDirection: 'row', gap: 12 },
  fieldIcon: { alignItems: 'center', borderRadius: 12, height: 36, justifyContent: 'center', marginTop: 2, width: 36 },
  fieldCopy: { flex: 1, gap: 6 },
  label: { fontFamily: fonts.semibold, fontSize: 14 },
  inputRow: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  unit: { fontFamily: fonts.semibold, fontSize: 13, minWidth: 40 },
  hint: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, marginTop: -6 },
  error: { fontFamily: fonts.regular, fontSize: 14 },
});
