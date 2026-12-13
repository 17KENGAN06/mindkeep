import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppButton } from '../../components/ui';
import { fonts } from '../../config/fonts';
import { mapAuthError } from '../auth/mapAuthError';
import { useTheme } from '../theme/useTheme';
import { useCreateNote } from './useNotes';

/**
 * A thought in one step, like on the site: just the text, no title, no link.
 * Saved as a "snippet" note.
 */
export function ThoughtComposer({
  autoFocus = false,
  onSaved,
  folderId = null,
}: {
  autoFocus?: boolean;
  onSaved?: () => void;
  /** The folder open on the notes screen: the thought is saved into it. */
  folderId?: string | null;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const createNote = useCreateNote();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const save = async () => {
    const content = text.trim();
    if (!content || createNote.isPending) return;
    setError(null);
    try {
      await createNote.mutateAsync({ kind: 'snippet', title: '', content, sourceUrl: null, folderId });
      setText('');
      setSaved(true);
      onSaved?.();
    } catch (caught) {
      setError(mapAuthError(caught, t));
    }
  };

  return (
    <View style={[styles.box, { backgroundColor: colors.panel, borderColor: colors.line }]}>
      <TextInput
        accessibilityLabel={t('notes.thought.label')}
        placeholder={t('notes.thought.placeholder')}
        placeholderTextColor={colors.muted}
        value={text}
        onChangeText={(value) => {
          setText(value);
          if (saved) setSaved(false);
          if (error) setError(null);
        }}
        autoFocus={autoFocus}
        multiline
        textAlignVertical="top"
        style={[styles.input, { color: colors.ink }]}
      />
      {error ? <Text style={[styles.note, { color: colors.danger }]}>{error}</Text> : null}
      {saved && !text ? <Text style={[styles.note, { color: colors.brand }]}>{t('notes.thought.saved')}</Text> : null}
      {text.trim() ? (
        <AppButton label={t('notes.thought.save')} loading={createNote.isPending} onPress={() => void save()} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 18, borderWidth: 1, padding: 12, gap: 10 },
  input: { minHeight: 64, fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, paddingHorizontal: 4, paddingTop: 4 },
  note: { fontFamily: fonts.regular, fontSize: 13, paddingHorizontal: 4 },
});
