import { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import type { FocusTimer } from '../../api/focus';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import { RingArc } from './FocusRing';
import { SilenceButton } from './focusUi';
import { clockLabel } from './useFocus';

/** Floating tab bar and its raised "+". */
const ABOVE_TAB_BAR = 104;

/** The folded timer above the tab bar. Without a timer it says that starting did not work. */
export function FocusPill({
  focus,
  left,
  alert,
  onSilence,
  onOpen,
}: {
  focus: FocusTimer | null;
  left: number;
  /** A signal waiting to be noticed. */
  alert: string | null;
  onSilence?: () => void;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  // Out of the way of the field being filled in, unless it has something to say.
  if (typing && !alert) return null;

  const over = left <= 0;
  const share = focus && focus.planSeconds > 0 ? left / focus.planSeconds : 0;
  const resting = focus?.phase === 'rest';
  const text = !focus
    ? t('focus.error')
    : alert
      ? alert
      : resting
        ? t(over ? 'focus.restOver' : 'focus.resting')
        : over
          ? t('focus.timeUp')
          : focus.running
            ? focus.title
            : t('focus.paused');
  return (
    <View pointerEvents="box-none" style={[styles.place, { bottom: insets.bottom + ABOVE_TAB_BAR }]}>
      {onSilence ? <SilenceButton onPress={onSilence} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={focus ? `${t('focus.open')}: ${focus.title}` : text}
        onPress={onOpen}
        style={({ pressed }) => [
          styles.pill,
          {
            backgroundColor: colors.panel,
            borderColor: alert || (focus && over) ? colors.brand : colors.line,
          },
          pressed && styles.pressed,
        ]}
      >
        {focus ? <RingArc size={36} stroke={3.5} share={resting ? 1 - share : share} /> : null}
        <View style={styles.copy}>
          {focus ? (
            <Text style={[styles.clock, { color: colors.ink }]}>{clockLabel(left)}</Text>
          ) : null}
          <Text numberOfLines={1} style={[styles.text, { color: focus ? colors.muted : colors.danger }]}>
            {text}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { alignItems: 'flex-start', gap: 10, left: 16, position: 'absolute', right: 16, zIndex: 20 },
  pill: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    elevation: 10,
    flexDirection: 'row',
    gap: 12,
    maxWidth: 340,
    minHeight: 56,
    paddingLeft: 10,
    paddingRight: 20,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
  },
  pressed: { opacity: 0.85 },
  copy: { flexShrink: 1 },
  clock: { fontFamily: fonts.bold, fontSize: 16, fontVariant: ['tabular-nums'], lineHeight: 20 },
  text: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17 },
});
