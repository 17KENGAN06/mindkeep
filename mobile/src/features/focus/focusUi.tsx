import BellOff from 'lucide-react-native/icons/bell-off';
import { useEffect, useRef, type ReactNode } from 'react';
import {
  Animated,
  BackHandler,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { FORM_MAX_WIDTH, useLayout } from '../../components/layout';
import { onPrimary, primarySurface } from '../../components/premium';
import { PrimaryFill } from '../../components/PrimaryFill';
import { fonts } from '../../config/fonts';
import { isReduceMotion } from '../a11y/reduceMotion';
import { useTheme } from '../theme/useTheme';

/** Android's back button closes the layer instead of leaving the screen under it. */
export function useBackCloses(onClose: () => void) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close.current();
      return true;
    });
    return () => subscription.remove();
  }, []);
}

/** 0 → 1 once, when the layer appears. */
export function useAppear(): Animated.Value {
  const value = useRef(new Animated.Value(isReduceMotion() ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(value, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, [value]);
  return value;
}

/**
 * A card over the dimmed page: at the bottom on phones, in the middle on tablets. Not a Modal: iOS
 * cannot open the timer's screen while a Modal is still closing.
 */
export function FocusSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { isTablet } = useLayout();
  const appear = useAppear();
  useBackCloses(onClose);
  return (
    <Animated.View accessibilityViewIsModal style={[styles.layer, { opacity: appear }]}>
      <Pressable
        accessibilityLabel={t('common.close')}
        onPress={onClose}
        style={[StyleSheet.absoluteFill, styles.dim]}
      />
      <KeyboardAvoidingView
        behavior="padding"
        pointerEvents="box-none"
        style={[
          styles.holder,
          isTablet && styles.holderTablet,
          { paddingBottom: insets.bottom + 16, paddingTop: insets.top + 16 },
        ]}
      >
        <Animated.View
          accessibilityLabel={title}
          style={[
            styles.sheet,
            { backgroundColor: colors.panel, borderColor: colors.line },
            {
              transform: [
                { translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
              ],
            },
          ]}
        >
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Animated.View>
  );
}

/** Stops the ringing. Any other touch does the same; the button says how. */
export function SilenceButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const { colors, theme } = useTheme();
  const ink = onPrimary(theme, colors.onBrand);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.silence, primarySurface(theme, pressed)]}
    >
      <PrimaryFill />
      <BellOff color={ink} size={16} />
      <Text numberOfLines={1} style={[styles.silenceText, { color: ink }]}>
        {t('focus.silence')}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, elevation: 40, zIndex: 40 },
  dim: { backgroundColor: 'rgba(0,0,0,0.55)' },
  holder: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 16 },
  holderTablet: { justifyContent: 'center' },
  sheet: {
    alignSelf: 'center',
    borderRadius: 26,
    borderWidth: 1,
    flexShrink: 1,
    maxWidth: FORM_MAX_WIDTH,
    overflow: 'hidden',
    width: '100%',
  },
  scroll: { flexGrow: 0 },
  body: { padding: 20 },
  silence: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 8,
    minHeight: 44,
    overflow: 'hidden',
    paddingHorizontal: 18,
  },
  silenceText: { fontFamily: fonts.semibold, fontSize: 14 },
});
