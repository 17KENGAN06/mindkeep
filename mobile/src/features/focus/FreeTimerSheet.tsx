import Minus from 'lucide-react-native/icons/minus';
import Plus from 'lucide-react-native/icons/plus';
import X from 'lucide-react-native/icons/x';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { FreeTimer } from '../../api/focus';
import { AppButton } from '../../components/ui';
import { fonts } from '../../config/fonts';
import { hoursLabel } from '../diary/format';
import { useTheme } from '../theme/useTheme';
import {
  FREE_MAX,
  FREE_MIN,
  partsOptions,
  preferredOption,
  readFocusSettings,
  saveFocusSettings,
} from './focusSettings';
import { FocusSheet } from './focusUi';

const PRESETS = [
  [10, 15, 20, 30],
  [45, 60, 90, 120],
];
/** Shorter timers need no rest inside. */
const BREAKS_FROM = 31;

function Choice({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[
        styles.choice,
        on
          ? { backgroundColor: colors.brand, borderColor: colors.brand }
          : { borderColor: colors.line },
      ]}
    >
      <Text
        numberOfLines={2}
        maxFontSizeMultiplier={1.2}
        style={[styles.choiceText, { color: on ? colors.onBrand : colors.muted }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Settings of a timer without a task: how long, what for, with rests or not. */
export function FreeTimerSheet({
  onStart,
  onClose,
}: {
  onStart: (settings: FreeTimer) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [minutes, setMinutes] = useState(() => readFocusSettings().minutes);
  const [breaks, setBreaks] = useState(() => readFocusSettings().breaks);
  const [stretch, setStretch] = useState(() => readFocusSettings().stretch);
  const [title, setTitle] = useState('');

  /** To the next multiple of five, so 25 → 30 and 1 → 5. */
  const step = (direction: 1 | -1) => {
    const next = direction > 0 ? Math.floor(minutes / 5) * 5 + 5 : Math.ceil(minutes / 5) * 5 - 5;
    setMinutes(Math.min(FREE_MAX, Math.max(FREE_MIN, next)));
  };
  const long = minutes >= BREAKS_FROM;
  const options = partsOptions(minutes);
  const chosen = preferredOption(options, stretch);

  const stepper = (direction: 1 | -1) => {
    const off = direction > 0 ? minutes >= FREE_MAX : minutes <= FREE_MIN;
    const Icon = direction > 0 ? Plus : Minus;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(direction > 0 ? 'focus.free.more' : 'focus.free.less')}
        disabled={off}
        onPress={() => step(direction)}
        style={({ pressed }) => [
          styles.step,
          { borderColor: pressed ? colors.brand : colors.line },
          off && styles.off,
        ]}
      >
        <Icon color={colors.ink} size={20} />
      </Pressable>
    );
  };

  return (
    <FocusSheet title={t('focus.free.title')} onClose={onClose}>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
          {t('focus.free.title')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          hitSlop={8}
          onPress={onClose}
          style={styles.close}
        >
          <X color={colors.muted} size={20} />
        </Pressable>
      </View>

      <View style={styles.time}>
        {stepper(-1)}
        <Text
          accessibilityLiveRegion="polite"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.minutes, { color: colors.ink }]}
        >
          {hoursLabel(minutes, t)}
        </Text>
        {stepper(1)}
      </View>

      <View style={styles.presets}>
        {PRESETS.map((row) => (
          <View key={row[0]} style={styles.row}>
            {row.map((preset) => (
              <Choice
                key={preset}
                label={hoursLabel(preset, t)}
                on={preset === minutes}
                onPress={() => setMinutes(preset)}
              />
            ))}
          </View>
        ))}
      </View>

      <TextInput
        value={title}
        maxLength={120}
        onChangeText={setTitle}
        accessibilityLabel={t('focus.free.what')}
        placeholder={t('focus.free.what')}
        placeholderTextColor={colors.muted}
        style={[styles.input, { borderColor: colors.line, color: colors.ink }]}
      />

      {/* Keeps its place, so the card does not jump while the time changes. */}
      <View
        style={!long && styles.hidden}
        pointerEvents={long ? 'auto' : 'none'}
        accessibilityElementsHidden={!long}
        importantForAccessibility={long ? 'auto' : 'no-hide-descendants'}
      >
        <View style={styles.breaks}>
          <View style={styles.breaksCopy}>
            <Text style={[styles.breaksTitle, { color: colors.ink }]}>{t('focus.free.breaks')}</Text>
            <Text style={[styles.breaksHint, { color: colors.muted }]}>{t('focus.free.breaksHint')}</Text>
          </View>
          <Switch
            accessibilityLabel={t('focus.free.breaks')}
            value={breaks}
            onValueChange={setBreaks}
            trackColor={{ false: colors.line, true: colors.brand }}
            thumbColor="#ffffff"
          />
        </View>
        <View style={[styles.row, !breaks && styles.hidden]} pointerEvents={breaks ? 'auto' : 'none'}>
          {options.map((option) => (
            <Choice
              key={option.stretch}
              label={`${option.parts} × ${hoursLabel(minutes / option.parts, t)}`}
              on={option.stretch === chosen.stretch}
              onPress={() => setStretch(option.stretch)}
            />
          ))}
        </View>
      </View>

      <View style={styles.start}>
        <AppButton
          icon="play"
          label={t('focus.free.start')}
          onPress={() => {
            saveFocusSettings({ minutes, breaks, stretch });
            onStart({
              title: title.trim() || t('focus.free.name'),
              minutes,
              ...(breaks && long ? { breaks: true, parts: chosen.parts } : { breaks: false }),
            });
          }}
        />
      </View>
    </FocusSheet>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 18 },
  close: { alignItems: 'center', height: 40, justifyContent: 'center', marginRight: -8, width: 40 },
  time: { alignItems: 'center', flexDirection: 'row', gap: 10, marginTop: 10 },
  minutes: { flex: 1, fontFamily: fonts.bold, fontSize: 32, textAlign: 'center' },
  step: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  off: { opacity: 0.4 },
  presets: { gap: 6, marginTop: 18 },
  row: { flexDirection: 'row', gap: 6 },
  choice: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 4,
  },
  choiceText: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 17, textAlign: 'center' },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    marginTop: 14,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  hidden: { opacity: 0 },
  breaks: { alignItems: 'center', flexDirection: 'row', gap: 12, marginBottom: 12, marginTop: 16 },
  breaksCopy: { flex: 1, gap: 2 },
  breaksTitle: { fontFamily: fonts.semibold, fontSize: 15 },
  breaksHint: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17 },
  start: { marginTop: 18 },
});
