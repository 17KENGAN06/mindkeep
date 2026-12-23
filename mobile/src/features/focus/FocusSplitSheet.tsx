import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppButton } from '../../components/ui';
import { fonts } from '../../config/fonts';
import type { DailyTask } from '../../types/dailyTask';
import { hoursLabel } from '../diary/format';
import { useTheme } from '../theme/useTheme';
import { partsOptions, preferredOption, saveFocusSettings, useFocusSettings } from './focusSettings';
import { FocusSheet } from './focusUi';

/** A long task: offers parts with rests, does not insist. */
export function FocusSplitSheet({
  task,
  busy,
  failed,
  onPick,
  onClose,
}: {
  task: DailyTask;
  busy: boolean;
  failed: boolean;
  onPick: (parts: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { stretch } = useFocusSettings();
  const options = partsOptions(task.minutes, true);
  const usual = preferredOption(options, stretch);
  return (
    <FocusSheet title={t('focus.split.title')} onClose={onClose}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
        {t('focus.split.title')}
      </Text>
      <Text style={[styles.body, { color: colors.muted }]}>
        {t('focus.split.body', { time: hoursLabel(task.minutes, t) })}
      </Text>
      <View style={styles.parts}>
        {Array.from({ length: usual.parts }, (_, index) => (
          <View key={index} style={[styles.part, { backgroundColor: colors.brand }]} />
        ))}
      </View>
      <View style={styles.buttons}>
        {options.map((option) => (
          <AppButton
            key={option.stretch}
            variant={option.stretch === usual.stretch ? 'primary' : 'secondary'}
            disabled={busy}
            label={t('focus.split.yes', {
              count: option.parts,
              time: hoursLabel(task.minutes / option.parts, t),
            })}
            onPress={() => {
              if (options.length > 1) saveFocusSettings({ stretch: option.stretch });
              onPick(option.parts);
            }}
          />
        ))}
        <AppButton variant="ghost" disabled={busy} label={t('focus.split.no')} onPress={() => onPick(1)} />
      </View>
      {failed ? (
        <Text accessibilityRole="alert" style={[styles.body, { color: colors.danger }]}>
          {t('focus.error')}
        </Text>
      ) : null}
    </FocusSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center' },
  body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, marginTop: 8, textAlign: 'center' },
  parts: { alignSelf: 'center', flexDirection: 'row', gap: 6, marginTop: 18, maxWidth: 256, width: '100%' },
  part: { borderRadius: 999, flex: 1, height: 8 },
  buttons: { gap: 8, marginTop: 22 },
});
