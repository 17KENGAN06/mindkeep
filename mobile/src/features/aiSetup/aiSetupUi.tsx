import { useState, type ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon, type AppIconName } from '../../components/AppIcon';
import { TimeWheel } from '../../components/TimeWheel';
import { AppButton, ChoiceChip } from '../../components/ui';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import { isReduceMotion } from '../a11y/reduceMotion';
import type { AppLanguage } from '../../i18n';
import { weekdayLabels } from '../../utils/date';

/** Label over a field, with an optional muted hint under it. */
export function FieldLabel({ label, hint }: { label: string; hint?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.labelBlock}>
      <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
      {hint ? <Text style={[styles.hint, { color: colors.muted }]}>{hint}</Text> : null}
    </View>
  );
}

/** Muted small text (hints under a group). */
export function Hint({ children, tone }: { children: ReactNode; tone?: 'danger' }) {
  const { colors } = useTheme();
  return <Text style={[styles.hint, { color: tone === 'danger' ? colors.danger : colors.muted }]}>{children}</Text>;
}

/** The app's text field, as in the section forms. */
export function Field({ style, multiline, ...props }: TextInputProps & { style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
      {...props}
      style={[
        styles.input,
        multiline && styles.multiline,
        { backgroundColor: colors.bg, borderColor: colors.line, color: colors.ink },
        style,
      ]}
    />
  );
}

/** Round icon-only button (remove, "as task"). */
export function IconButton({
  icon,
  label,
  onPress,
  tone,
}: {
  icon: AppIconName;
  label: string;
  onPress: () => void;
  tone?: 'danger';
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        { borderColor: colors.line, backgroundColor: pressed ? `${colors.brand}14` : 'transparent' },
      ]}
    >
      <AppIcon name={icon} size={18} color={tone === 'danger' ? colors.danger : colors.muted} />
    </Pressable>
  );
}

/** A row of chips that scrolls sideways when it does not fit (how often, minutes). */
export function ChipRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
      {children}
    </ScrollView>
  );
}

/** Chips that wrap onto more lines (sections, examples, activity). */
export function ChipWrap({ children }: { children: ReactNode }) {
  return <View style={styles.chipWrap}>{children}</View>;
}

/** Mon–Sun toggles (ISO weekdays 1–7). */
export function DayToggles({
  value,
  onChange,
  language,
}: {
  value: number[];
  onChange: (days: number[]) => void;
  language: AppLanguage;
}) {
  const labels = weekdayLabels(language);
  return (
    <ChipWrap>
      {labels.map((label, index) => {
        const day = index + 1;
        const on = value.includes(day);
        return (
          <ChoiceChip
            key={day}
            label={label}
            selected={on}
            onPress={() => onChange(on ? value.filter((item) => item !== day) : [...value, day].sort())}
          />
        );
      })}
    </ChipWrap>
  );
}

const pad = (value: number) => String(value).padStart(2, '0');

/** "HH:MM" or empty; a tap opens the clock drums. */
export function TimeField({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (time: string) => void;
  label: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [hour, setHour] = useState(8);
  const [minute, setMinute] = useState(0);

  const openPicker = () => {
    const match = /^(\d{2}):(\d{2})$/.exec(value);
    setHour(match ? Number(match[1]) : 8);
    setMinute(match ? Number(match[2]) : 0);
    setOpen(true);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={openPicker}
        style={[styles.timeButton, { backgroundColor: colors.bg, borderColor: colors.line }]}
      >
        <AppIcon name="time-outline" size={16} color={value ? colors.brand : colors.muted} />
        <Text style={[styles.timeText, { color: value ? colors.ink : colors.muted }]}>{value || '—'}</Text>
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType={isReduceMotion() ? 'none' : 'fade'}
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={[styles.timeSheet, { backgroundColor: colors.panel, borderColor: colors.line }]}>
            <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
            <TimeWheel
              hour={hour}
              minute={minute}
              hourLabel={t('notifications.push.hours')}
              minuteLabel={t('notifications.push.minutes')}
              onChange={(nextHour, nextMinute) => {
                setHour(nextHour);
                setMinute(nextMinute);
              }}
            />
            <View style={styles.timeActions}>
              {value ? (
                <View style={styles.flex}>
                  <AppButton
                    variant="secondary"
                    label={t('aiSetup.review.remove')}
                    onPress={() => {
                      onChange('');
                      setOpen(false);
                    }}
                  />
                </View>
              ) : null}
              <View style={styles.flex}>
                <AppButton
                  label={t('common.save')}
                  onPress={() => {
                    onChange(`${pad(hour)}:${pad(minute)}`);
                    setOpen(false);
                  }}
                />
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  labelBlock: { gap: 2 },
  label: { fontFamily: fonts.semibold, fontSize: 15 },
  hint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 15.5,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  multiline: { minHeight: 110, maxHeight: 320, paddingTop: 12 },
  iconButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  chipRow: { gap: 8, paddingRight: 4 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  timeButton: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  timeText: { fontFamily: fonts.semibold, fontSize: 15, fontVariant: ['tabular-nums'] },
  backdrop: { alignItems: 'center', backgroundColor: '#0008', flex: 1, justifyContent: 'center', padding: 24 },
  timeSheet: { borderRadius: 24, borderWidth: 1, gap: 14, maxWidth: 380, padding: 18, width: '100%' },
  timeActions: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
});
