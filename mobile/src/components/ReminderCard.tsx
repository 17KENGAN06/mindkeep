import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../features/theme/useTheme';
import type { Reminder } from '../types/reminder';
import { SourceLink } from './SourceLink';
import { AppButton, Badge } from './ui';
import { fonts } from '../config/fonts';

type ReminderCardProps = {
  reminder: Reminder;
  canResolve?: boolean;
  actionsDisabled?: boolean;
  isCompleting?: boolean;
  isSkipping?: boolean;
  onComplete: (id: string) => void;
  onSkip: (id: string) => void;
  onOpenMaterial: (id: string) => void;
};

/**
 * One review to do: tap the card to open the material, then "Completed" (or the quiet "Skip").
 * Kept short on purpose; dates and the full text live on the material screen.
 */
export function ReminderCard({
  reminder,
  canResolve = true,
  actionsDisabled = false,
  isCompleting = false,
  isSkipping = false,
  onComplete,
  onSkip,
  onOpenMaterial,
}: ReminderCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { material } = reminder;
  const overdue = reminder.status === 'OVERDUE' || reminder.daysOverdue > 0;
  const meta = [
    material.category?.name ?? t('materials.fields.noCategory'),
    `#${reminder.sequenceNumber} · ${t(`materials.intervals.${reminder.intervalType}`)}`,
  ].join(' · ');

  return (
    <View style={[styles.card, { backgroundColor: colors.panel, borderColor: overdue ? `${colors.danger}66` : colors.line }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('review.openMaterial')}
        onPress={() => onOpenMaterial(material.id)}
        style={({ pressed }) => [styles.head, { opacity: pressed ? 0.7 : 1 }]}
      >
        <View style={styles.headText}>
          <Text style={[styles.title, { color: colors.ink }]}>{material.title}</Text>
          <Text style={[styles.meta, { color: colors.muted }]} numberOfLines={1}>
            {meta}
          </Text>
        </View>
        {overdue ? <Badge tone="danger" label={t('materials.reminderStatus.OVERDUE')} /> : null}
      </Pressable>

      {material.sourceUrl ? (
        <View style={styles.block}>
          <SourceLink href={material.sourceUrl} />
        </View>
      ) : null}

      {canResolve ? (
        <View style={styles.actions}>
          <View style={styles.primary}>
            <AppButton
              label={t('review.completed')}
              loading={isCompleting}
              disabled={actionsDisabled}
              onPress={() => onComplete(reminder.id)}
            />
          </View>
          <AppButton
            variant="ghost"
            label={t('review.skip')}
            loading={isSkipping}
            disabled={actionsDisabled}
            onPress={() => onSkip(reminder.id)}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, padding: 16 },
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' },
  headText: { flex: 1 },
  title: { fontSize: 17, fontFamily: fonts.bold },
  meta: { fontFamily: fonts.regular, fontSize: 13, marginTop: 4 },
  block: { marginTop: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  primary: { flex: 1 },
});
