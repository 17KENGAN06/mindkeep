import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import NotebookPen from 'lucide-react-native/icons/notebook-pen';
import { fonts } from '../../config/fonts';
import type { DiaryDayPayload } from '../../types/diary';
import { useTheme } from '../theme/useTheme';
import { DiaryCard } from './DiaryCard';
import { DIARY_MAX_SHORT, DIARY_MAX_TEXT } from './limits';

type Fields = { text: string; wins: string; blockers: string; tomorrow: string };
type FieldKey = keyof Fields;

const PROMPTS = ['wins', 'blockers', 'tomorrow'] as const;
const AUTOSAVE_MS = 1200;

/**
 * The day in the user's own words. Saves by itself a moment after typing stops, when a field loses
 * focus, when the app goes to the background and when the page closes; the parent remounts it per
 * day (key = date), so drafts never leak between days.
 */
export function DiaryWriting({
  date,
  initial,
  onSave,
  saving,
  failed,
}: {
  date: string;
  initial: Fields;
  onSave: (date: string, payload: DiaryDayPayload) => Promise<unknown>;
  saving: boolean;
  failed: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [fields, setFields] = useState<Fields>(initial);
  const [dirty, setDirty] = useState(false);
  const latest = useRef<Fields>(initial);
  const saved = useRef<Fields>(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = () => {
    clearTimeout(timer.current);
    const current = latest.current;
    const changed: DiaryDayPayload = {};
    (Object.keys(current) as FieldKey[]).forEach((key) => {
      if (current[key] !== saved.current[key]) changed[key] = current[key];
    });
    if (Object.keys(changed).length === 0) {
      setDirty(false);
      return;
    }
    const before = saved.current;
    saved.current = { ...saved.current, ...changed };
    void onSave(date, changed)
      .then(() => setDirty(false))
      .catch(() => {
        // Not saved: keep the text and try again on the next change or blur.
        saved.current = before;
      });
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flushRef.current();
    });
    return () => {
      subscription.remove();
      flushRef.current();
    };
  }, []);

  const change = (key: FieldKey, value: string) => {
    latest.current = { ...latest.current, [key]: value };
    setFields(latest.current);
    setDirty(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flushRef.current(), AUTOSAVE_MS);
  };

  const status = failed
    ? t('diary.writing.failed')
    : saving || dirty
      ? t('diary.writing.saving')
      : t('diary.writing.saved');

  const field = (key: FieldKey, placeholder: string, label: string, max: number, tall: boolean) => (
    <TextInput
      accessibilityLabel={label}
      value={fields[key]}
      onChangeText={(value) => change(key, value)}
      onBlur={() => flushRef.current()}
      maxLength={max}
      multiline
      // Grows with the text and lets the page scroll, instead of a small scroll box inside it.
      scrollEnabled={false}
      textAlignVertical="top"
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      style={[
        styles.input,
        tall ? styles.tall : styles.short,
        { backgroundColor: `${colors.bg}8c`, borderColor: colors.line, color: colors.ink },
      ]}
    />
  );

  return (
    <DiaryCard
      Icon={NotebookPen}
      title={t('diary.writing.title')}
      right={
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.status, { color: failed ? colors.danger : colors.muted }]}
        >
          {status}
        </Text>
      }
    >
      {field('text', t('diary.writing.placeholder'), t('diary.writing.title'), DIARY_MAX_TEXT, true)}
      {PROMPTS.map((key) => (
        <View key={key} style={styles.prompt}>
          <Text style={[styles.label, { color: colors.muted }]}>{t(`diary.writing.${key}`)}</Text>
          {field(key, t(`diary.writing.${key}Placeholder`), t(`diary.writing.${key}`), DIARY_MAX_SHORT, false)}
        </View>
      ))}
    </DiaryCard>
  );
}

const styles = StyleSheet.create({
  status: { fontFamily: fonts.regular, fontSize: 12.5 },
  prompt: { gap: 6 },
  label: { fontFamily: fonts.medium, fontSize: 13 },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 23,
    paddingHorizontal: 13,
    paddingBottom: 11,
    paddingTop: 11,
  },
  tall: { minHeight: 140 },
  short: { minHeight: 52 },
});
