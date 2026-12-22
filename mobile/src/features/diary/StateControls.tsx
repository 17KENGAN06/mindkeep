import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Minus from 'lucide-react-native/icons/minus';
import Moon from 'lucide-react-native/icons/moon';
import Plus from 'lucide-react-native/icons/plus';
import X from 'lucide-react-native/icons/x';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import { DIARY_TAG_MAX_LENGTH, DIARY_TAGS_MAX } from './limits';
import { LOAD_KEYS, LOAD_LEVELS, PRESET_TAGS, isPresetTag, moodColor, moodSoft } from './weather';

function Label({ text, value }: { text: string; value?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.labelRow}>
      <Text style={[styles.label, { color: colors.ink }]}>{text}</Text>
      {value ? <Text style={[styles.value, { color: colors.muted }]}>{value}</Text> : null}
    </View>
  );
}

/** Energy as a five-bar battery, tinted with the day's weather colour. */
export function EnergyBars({
  value,
  mood,
  onChange,
}: {
  value: number | null;
  mood: number | null;
  onChange: (energy: number) => void;
}) {
  const { t } = useTranslation();
  const { colors, theme } = useTheme();
  const tint = mood ?? 4;
  return (
    <View style={styles.block}>
      <Label
        text={t('diary.energy.label')}
        value={value ? t('diary.energy.value', { value }) : t('diary.notMarked')}
      />
      <View accessibilityRole="radiogroup" accessibilityLabel={t('diary.energy.label')} style={styles.bars}>
        {[1, 2, 3, 4, 5].map((level) => (
          <Pressable
            key={level}
            accessibilityRole="radio"
            accessibilityState={{ checked: value === level }}
            accessibilityLabel={t('diary.energy.value', { value: level })}
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => onChange(level)}
            style={({ pressed }) => [
              styles.bar,
              {
                backgroundColor:
                  value !== null && level <= value ? moodColor(tint, theme) : moodSoft(tint, theme, 7),
                borderColor: colors.line,
              },
              pressed && { opacity: 0.7 },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

/** How heavy the day felt: light, normal, a lot, too much. */
export function LoadPicker({ value, onChange }: { value: number | null; onChange: (load: number) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={styles.block}>
      <Label text={t('diary.load.label')} />
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('diary.load.label')}
        style={[styles.segments, { backgroundColor: `${colors.ink}0a` }]}
      >
        {LOAD_LEVELS.map((level) => {
          const active = value === level;
          return (
            <Pressable
              key={level}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => onChange(level)}
              style={({ pressed }) => [
                styles.segment,
                active && { backgroundColor: colors.brand },
                pressed && !active && { backgroundColor: `${colors.brand}14` },
              ]}
            >
              <Text
                style={[styles.segmentText, { color: active ? colors.onBrand : colors.muted }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {t(`diary.load.${LOAD_KEYS[level]}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Hours of sleep in half-hour steps. */
export function SleepStepper({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (hours: number | null) => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const step = (delta: number) => {
    // The first tap marks a usual night; the next ones move it.
    const next = value === null ? 7.5 : Math.min(24, Math.max(0, Math.round((value + delta) * 2) / 2));
    onChange(next);
  };
  const button = (label: string, delta: number, Icon: typeof Minus) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={() => step(delta)}
      style={({ pressed }) => [
        styles.round,
        { borderColor: pressed ? colors.brand : colors.line },
        pressed && { backgroundColor: `${colors.brand}14` },
      ]}
    >
      <Icon color={colors.ink} size={18} strokeWidth={2} />
    </Pressable>
  );
  return (
    <View style={styles.sleep}>
      <View style={styles.sleepName}>
        <Moon color={colors.muted} size={17} strokeWidth={1.9} />
        <Text style={[styles.label, { color: colors.ink }]}>{t('diary.sleep.label')}</Text>
        {value !== null ? (
          <Pressable accessibilityRole="button" hitSlop={10} onPress={() => onChange(null)}>
            <Text style={[styles.value, { color: colors.muted }]}>{t('diary.clear')}</Text>
          </Pressable>
        ) : null}
      </View>
      {button(t('diary.sleep.less'), -0.5, Minus)}
      <Text style={[styles.sleepValue, { color: value === null ? colors.muted : colors.ink }]}>
        {value === null
          ? '—'
          : t('diary.sleep.hours', { value: value.toLocaleString(i18n.resolvedLanguage) })}
      </Text>
      {button(t('diary.sleep.more'), 0.5, Plus)}
    </View>
  );
}

/** "What affected the day": preset tags plus the user's own. */
export function TagPicker({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [draft, setDraft] = useState('');
  const custom = value.filter((tag) => !isPresetTag(tag));
  const full = value.length >= DIARY_TAGS_MAX;

  const toggle = (tag: string) => {
    if (value.includes(tag)) onChange(value.filter((item) => item !== tag));
    else if (!full) onChange([...value, tag]);
  };

  const addCustom = () => {
    const tag = draft.trim().slice(0, DIARY_TAG_MAX_LENGTH);
    setDraft('');
    if (!tag || full || value.some((item) => item.toLocaleLowerCase() === tag.toLocaleLowerCase())) return;
    onChange([...value, tag]);
  };

  const chip = (tag: string, text: string, own: boolean) => {
    const active = value.includes(tag);
    return (
      <Pressable
        key={tag}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        accessibilityLabel={own ? t('diary.tags.remove', { tag }) : text}
        hitSlop={3}
        onPress={() => toggle(tag)}
        style={({ pressed }) => [
          styles.chip,
          active
            ? { backgroundColor: `${colors.brand}24`, borderColor: `${colors.brand}66` }
            : { borderColor: colors.line },
          pressed && { opacity: 0.7 },
        ]}
      >
        <Text style={[styles.chipText, { color: active ? colors.brand : colors.muted }]}>{text}</Text>
        {own ? <X color={colors.brand} size={13} strokeWidth={2.2} /> : null}
      </Pressable>
    );
  };

  return (
    <View style={styles.block}>
      <Label text={t('diary.tags.label')} />
      <View style={styles.chips}>
        {PRESET_TAGS.map((tag) => chip(tag, t(`diary.tags.${tag}`), false))}
        {custom.map((tag) => chip(tag, tag, true))}
        <TextInput
          accessibilityLabel={t('diary.tags.add')}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={addCustom}
          onBlur={addCustom}
          editable={!full}
          maxLength={DIARY_TAG_MAX_LENGTH}
          placeholder={t('diary.tags.addPlaceholder')}
          placeholderTextColor={colors.muted}
          returnKeyType="done"
          style={[styles.chip, styles.chipInput, { borderColor: colors.line, color: colors.ink }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  labelRow: { alignItems: 'baseline', flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  label: { fontFamily: fonts.medium, fontSize: 14 },
  value: { fontFamily: fonts.regular, fontSize: 12.5 },
  bars: { flexDirection: 'row', gap: 6 },
  bar: { borderRadius: 10, borderWidth: 1, flex: 1, height: 34 },
  segments: { borderRadius: 999, flexDirection: 'row', gap: 2, padding: 4 },
  segment: {
    alignItems: 'center',
    borderRadius: 999,
    flex: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 4,
  },
  segmentText: { fontFamily: fonts.semibold, fontSize: 12.5 },
  sleep: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  sleepName: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 7 },
  sleepValue: { fontFamily: fonts.semibold, fontSize: 15, minWidth: 58, textAlign: 'center' },
  round: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 13,
  },
  chipText: { fontFamily: fonts.medium, fontSize: 13 },
  chipInput: { fontFamily: fonts.regular, fontSize: 13, minWidth: 110, paddingVertical: 0 },
});
