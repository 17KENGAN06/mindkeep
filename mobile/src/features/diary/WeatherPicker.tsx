import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Cloud from 'lucide-react-native/icons/cloud';
import { fonts } from '../../config/fonts';
import { isReduceMotion } from '../a11y/reduceMotion';
import { useTheme } from '../theme/useTheme';
import { moodColor, moodSoft, weatherFor, weatherScale } from './weather';

/** The big round "weather" of the day, coloured by the chosen state. */
export function WeatherOrb({
  mood,
  date,
  size = 'lg',
}: {
  mood: number | null;
  date: string;
  size?: 'sm' | 'lg';
}) {
  const { colors, theme } = useTheme();
  const weather = weatherFor(mood, date);
  const Icon = weather?.Icon ?? Cloud;
  const box = size === 'lg' ? 84 : 44;
  const pop = useRef(new Animated.Value(1)).current;
  const label = weather?.label ?? null;
  const shown = useRef(label);

  useEffect(() => {
    if (shown.current === label) return;
    shown.current = label;
    if (isReduceMotion()) return;
    pop.setValue(0.6);
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }).start();
  }, [label, pop]);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.orb,
        { borderRadius: box / 2, height: box, width: box },
        weather
          ? { backgroundColor: moodSoft(weather.value, theme, 22) }
          : { borderColor: colors.line, borderStyle: 'dashed', borderWidth: 1 },
      ]}
    >
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <Icon
          color={weather ? moodColor(weather.value, theme) : colors.muted}
          size={size === 'lg' ? 40 : 21}
          strokeWidth={1.75}
        />
      </Animated.View>
    </View>
  );
}

type WeatherPickerProps = {
  value: number | null;
  /** The day being marked: in winter rain and storm read as snow and blizzard. */
  date: string;
  onChange: (mood: number) => void;
  /** Icons only (the card on Home). */
  compact?: boolean;
};

/** Five states to tap: storm, rain, cloudy, clear, sunny (blizzard and snow in winter). */
export function WeatherPicker({ value, date, onChange, compact = false }: WeatherPickerProps) {
  const { t } = useTranslation();
  const { colors, theme } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('diary.weather.question')} style={styles.row}>
      {weatherScale(date).map(({ value: mood, key, label, Icon }) => {
        const active = value === mood;
        const tint = active ? moodColor(mood, theme) : colors.muted;
        return (
          <Pressable
            key={key}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            accessibilityLabel={t(`diary.weather.${label}`)}
            onPress={() => onChange(mood)}
            style={({ pressed }) => [
              styles.option,
              compact && styles.optionCompact,
              active
                ? { backgroundColor: moodSoft(mood, theme, 20), borderColor: moodSoft(mood, theme, 45) }
                : { borderColor: colors.line },
              pressed && styles.pressed,
            ]}
          >
            <Icon color={tint} size={compact ? 22 : 24} strokeWidth={1.75} />
            {compact ? null : (
              <Text
                style={[styles.optionLabel, { color: active ? colors.ink : colors.muted }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {t(`diary.weather.${label}`)}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  orb: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 6 },
  option: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flex: 1,
    gap: 6,
    justifyContent: 'center',
    minHeight: 68,
    paddingHorizontal: 3,
    paddingVertical: 10,
  },
  optionCompact: { minHeight: 48, paddingVertical: 8 },
  optionLabel: { fontFamily: fonts.medium, fontSize: 11.5, maxWidth: '100%' },
  pressed: { transform: [{ scale: 0.95 }] },
});
