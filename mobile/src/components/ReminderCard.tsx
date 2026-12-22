import { useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { fonts } from '../config/fonts';
import { isReduceMotion } from '../features/a11y/reduceMotion';
import { ReviewTrail } from '../features/reminders/ReviewTrail';
import { formatDays, stepsFromReview } from '../features/reminders/reviewTrailSteps';
import { useTheme } from '../features/theme/useTheme';
import type { AppLanguage } from '../i18n';
import type { Reminder } from '../types/reminder';
import { AppIcon } from './AppIcon';
import { CardSheen } from './CardSheen';
import { MaterialBody } from './MaterialBody';
import { SourceLink } from './SourceLink';
import { AppButton } from './ui';

type ReminderCardProps = {
  reminder: Reminder;
  actionsDisabled?: boolean;
  isCompleting?: boolean;
  isSkipping?: boolean;
  onComplete: (id: string) => void;
  onSkip: (id: string) => void;
  onOpenMaterial: (id: string) => void;
};

/** The review in focus: one material, large, with its path and the two answers (site: ReminderCard). */
export function ReminderCard({
  reminder,
  actionsDisabled = false,
  isCompleting = false,
  isSkipping = false,
  onComplete,
  onSkip,
  onOpenMaterial,
}: ReminderCardProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const [open, setOpen] = useState(false);
  const { material } = reminder;
  const overdue = reminder.status === 'OVERDUE' || reminder.daysOverdue > 0;
  const late = reminder.daysOverdue > 0 ? formatDays(reminder.daysOverdue, language) : null;

  return (
    <View style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}>
      <CardSheen radius={28} />
      <View style={styles.tags}>
        <View style={[styles.tag, { borderColor: colors.line }]}>
          <Text style={[styles.tagText, { color: colors.muted }]} numberOfLines={1}>
            {material.category?.name ?? t('materials.fields.noCategory')}
          </Text>
        </View>
        {overdue ? (
          <View style={[styles.tag, { backgroundColor: `${colors.danger}1a`, borderColor: 'transparent' }]}>
            <Text style={[styles.tagText, { color: colors.danger }]}>
              {[t('materials.reminderStatus.OVERDUE'), late].filter(Boolean).join(' · ')}
            </Text>
          </View>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('review.openMaterial')}
        onPress={() => onOpenMaterial(material.id)}
        style={({ pressed }) => pressed && { opacity: 0.7 }}
      >
        <Text style={[styles.title, { color: colors.ink }]}>{material.title}</Text>
      </Pressable>

      <ReviewTrail size="lg" steps={stepsFromReview(reminder.sequenceNumber, overdue)} />

      {material.content?.trim() ? (
        <View style={[styles.content, { backgroundColor: colors.bg, borderColor: colors.line }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={() => {
              if (!isReduceMotion()) {
                LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
              }
              setOpen((value) => !value);
            }}
            style={styles.contentHead}
          >
            <AppIcon name="book-outline" size={17} color={colors.brand} />
            <Text style={[styles.contentTitle, { color: colors.ink }]}>{t('materials.fields.content')}</Text>
            <View style={open && styles.turned}>
              <AppIcon name="chevron-down" size={18} color={colors.muted} />
            </View>
          </Pressable>
          {open ? (
            <View style={[styles.contentBody, { borderTopColor: colors.line }]}>
              <MaterialBody content={material.content} />
            </View>
          ) : null}
        </View>
      ) : null}
      {material.sourceUrl ? <SourceLink href={material.sourceUrl} /> : null}

      <View style={styles.actions}>
        <AppButton
          size="large"
          icon="checkmark"
          label={t('review.completed')}
          loading={isCompleting}
          disabled={actionsDisabled}
          onPress={() => onComplete(reminder.id)}
        />
        <AppButton
          variant="ghost"
          label={t('review.skip')}
          loading={isSkipping}
          disabled={actionsDisabled}
          onPress={() => onSkip(reminder.id)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 28, borderWidth: 1, gap: 20, overflow: 'hidden', padding: 20, paddingBottom: 12 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  tag: { borderRadius: 999, borderWidth: 1, maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 5 },
  tagText: { fontFamily: fonts.semibold, fontSize: 12 },
  title: {
    fontFamily: fonts.display,
    fontSize: 24,
    letterSpacing: -0.4,
    lineHeight: 30,
    textAlign: 'center',
  },
  content: { borderRadius: 18, borderWidth: 1 },
  contentHead: { alignItems: 'center', flexDirection: 'row', gap: 10, minHeight: 50, paddingHorizontal: 14 },
  contentTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 14.5 },
  contentBody: { borderTopWidth: 1, padding: 14 },
  turned: { transform: [{ rotate: '180deg' }] },
  actions: { gap: 4 },
});
