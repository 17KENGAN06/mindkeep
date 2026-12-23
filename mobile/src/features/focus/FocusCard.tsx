import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppButton } from '../../components/ui';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import { useFocusLeft, useFocusTimer } from './focusContext';
import { RingArc } from './FocusRing';
import { useFocusSettings } from './focusSettings';
import { clockLabel } from './useFocus';

/** A timer for anything, no task needed; while a timer runs, the card shows it. */
export function FocusCard() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const timer = useFocusTimer();
  const left = useFocusLeft();
  const { minutes } = useFocusSettings();
  if (!timer) return null;

  const { focus } = timer;
  const share = focus && focus.planSeconds > 0 ? left / focus.planSeconds : 1;
  return (
    <View style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}>
      <View style={styles.row}>
        <View>
          <RingArc size={80} stroke={4.5} share={share} />
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.1}
              style={[styles.clock, { color: colors.ink }]}
            >
              {clockLabel(focus ? left : minutes * 60)}
            </Text>
          </View>
        </View>
        <View style={styles.copy}>
          <Text numberOfLines={2} style={[styles.title, { color: colors.ink }]}>
            {focus ? focus.title : t('focus.free.card')}
          </Text>
          <Text style={[styles.hint, { color: colors.muted }]}>
            {focus
              ? t(
                  focus.phase === 'rest'
                    ? left > 0
                      ? 'focus.resting'
                      : 'focus.restOver'
                    : left <= 0
                      ? 'focus.timeUp'
                      : focus.running
                        ? 'focus.working'
                        : 'focus.paused',
                )
              : t('focus.free.hint')}
          </Text>
        </View>
      </View>
      <AppButton
        icon={focus ? 'play' : 'options-outline'}
        label={t(focus ? 'focus.open' : 'focus.free.setup')}
        onPress={focus ? timer.show : timer.setup}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, gap: 14, padding: 16 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 16 },
  center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  clock: { fontFamily: fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  copy: { flex: 1, gap: 3 },
  title: { fontFamily: fonts.bold, fontSize: 16 },
  hint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
});
