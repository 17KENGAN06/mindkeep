import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../components/AppIcon';
import { userHasModule } from '../../config/appModules';
import { fonts } from '../../config/fonts';
import type { AppLanguage } from '../../i18n';
import type { AiSetupTask } from '../../types/aiSetup';
import { weekdayLabels, weekdayLong } from '../../utils/date';
import { useAuth } from '../auth/useAuth';
import { useTheme } from '../theme/useTheme';
import { hoursLabel } from './format';
import { applyPlanAdvice, buildPlanAdvice, type PlanAdvice } from './planAdvice';
import { useDiaryInsights } from './useDiary';

/**
 * Advice from the user's own diary under an AI plan (site: PlanAdviceList). Only a suggestion:
 * "Apply" moves the listed tasks to other weekdays in the draft (nothing is saved until the plan is
 * approved); "Keep as is" hides it. Shows nothing without the diary or enough check-ins.
 */
export function PlanAdviceList({
  tasks,
  onTasksChange,
}: {
  tasks: AiSetupTask[];
  onTasksChange: (tasks: AiSetupTask[]) => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const { user } = useAuth();
  const diaryOn = userHasModule(user, 'notes');
  const { data } = useDiaryInsights(diaryOn);
  const [hidden, setHidden] = useState<string[]>([]);

  if (!diaryOn || !data) return null;
  const advice = buildPlanAdvice(tasks, data.patterns, data.normMinutes).filter(
    (item) => !hidden.includes(item.id),
  );
  if (advice.length === 0) return null;

  const days = weekdayLabels(language);
  const text = (item: PlanAdvice) => {
    const day = weekdayLong(`2024-01-0${item.weekday}`, language); // 2024-01-01 is a Monday.
    return item.kind === 'lowEnergy'
      ? t('diary.advice.lowEnergy', {
          day,
          energy: item.energy.toLocaleString(language),
          usual: item.usualEnergy.toLocaleString(language),
        })
      : t('diary.advice.fullDay', {
          day,
          time: hoursLabel(item.minutes, t),
          norm: hoursLabel(item.normMinutes, t),
        });
  };

  return (
    <>
      {advice.map((item) => (
        <View
          key={item.id}
          style={[styles.card, { backgroundColor: `${colors.brand}12`, borderColor: `${colors.brand}40` }]}
        >
          <View style={styles.head}>
            <AppIcon name="journal-outline" size={16} color={colors.brand} />
            <Text style={[styles.eyebrow, { color: colors.brand }]}>{t('diary.advice.title')}</Text>
          </View>
          <Text style={[styles.text, { color: colors.ink }]}>{text(item)}</Text>
          {item.moves.map((move) => (
            <View key={move.index} style={styles.move}>
              <Text style={[styles.moveTitle, { color: colors.ink }]} numberOfLines={1}>
                {move.title}
              </Text>
              <Text style={[styles.moveDays, { color: colors.muted }]}>
                {days[move.from - 1]} → {days[move.to - 1]}
              </Text>
            </View>
          ))}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onTasksChange(applyPlanAdvice(tasks, item));
                setHidden((ids) => [...ids, item.id]);
              }}
              style={({ pressed }) => [
                styles.action,
                { backgroundColor: colors.brand, borderColor: colors.brand },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={[styles.actionText, { color: colors.onBrand }]}>{t('diary.advice.apply')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setHidden((ids) => [...ids, item.id])}
              style={({ pressed }) => [
                styles.action,
                { backgroundColor: colors.panel, borderColor: colors.line },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={[styles.actionText, { color: colors.ink }]}>{t('diary.advice.keep')}</Text>
            </Pressable>
          </View>
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, gap: 8, padding: 13 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 7 },
  eyebrow: { fontFamily: fonts.semibold, fontSize: 11.5, letterSpacing: 0.4, textTransform: 'uppercase' },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  move: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  moveTitle: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 13 },
  moveDays: { fontFamily: fonts.regular, fontSize: 13 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  action: { borderRadius: 999, borderWidth: 1, justifyContent: 'center', minHeight: 38, paddingHorizontal: 16 },
  actionText: { fontFamily: fonts.semibold, fontSize: 13.5 },
});
