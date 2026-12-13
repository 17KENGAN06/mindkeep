import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SectionScrollView } from '../../components/SectionScrollView';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { InlineQueryError, QueryErrorView } from '../../components/QueryState';
import { AppButton } from '../../components/ui';
import { mapAuthError } from '../../features/auth/mapAuthError';
import { useUnsavedChangesGuard } from '../../features/forms/useUnsavedChangesGuard';
import { useCreateNote, useNote, useUpdateNote } from '../../features/notes/useNotes';
import { NoteFolderPicker } from '../../features/notes/NoteFolderBar';
import { useTheme } from '../../features/theme/useTheme';
import type { MoreStackParamList } from '../../navigation/types';
import { fonts } from '../../config/fonts';

const MAX_TITLE = 200;
const MAX_CONTENT = 50000;

type NoteDraft = { title: string; content: string; sourceUrl: string };
const EMPTY_DRAFT: NoteDraft = { title: '', content: '', sourceUrl: '' };

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function NoteEditorScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const route = useRoute();
  const id = route.name === 'NoteEdit' ? (route.params as { id: string }).id : undefined;
  const isEdit = Boolean(id);
  const noteQuery = useNote(id);
  const createNote = useCreateNote();
  const updateNote = useUpdateNote();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  // New notes only; an existing note is moved from its own page.
  const [folderId, setFolderId] = useState<string | null>(
    isEdit ? null : ((route.params as { folderId?: string } | undefined)?.folderId ?? null),
  );
  // What the form started from: the loaded note (edit) or blank (create). Null until loaded.
  const [initial, setInitial] = useState<NoteDraft | null>(isEdit ? null : EMPTY_DRAFT);

  // Fill the form once; later refetches (focus/foreground) must not overwrite what is typed.
  useEffect(() => {
    if (!noteQuery.data || initial) return;
    const loaded: NoteDraft = {
      title: noteQuery.data.title,
      content: noteQuery.data.content,
      sourceUrl: noteQuery.data.sourceUrl ?? '',
    };
    setTitle(loaded.title);
    setContent(loaded.content);
    setSourceUrl(loaded.sourceUrl);
    setInitial(loaded);
  }, [initial, noteQuery.data]);

  const dirty =
    initial !== null &&
    (title.trim() !== initial.title.trim() ||
      content.trim() !== initial.content.trim() ||
      sourceUrl.trim() !== initial.sourceUrl.trim());
  const guard = useUnsavedChangesGuard(dirty);

  const onSubmit = async () => {
    setError(null);
    if (!title.trim()) {
      setError(t('notes.errors.titleRequired'));
      return;
    }
    if (title.trim().length > MAX_TITLE) {
      setError(t('notes.errors.titleMax'));
      return;
    }
    if (!content.trim()) {
      setError(t('notes.errors.contentRequired'));
      return;
    }
    if (content.length > MAX_CONTENT) {
      setError(t('notes.errors.contentMax'));
      return;
    }
    const url = sourceUrl.trim();
    if (url && !isHttpUrl(url)) {
      setError(t('notes.errors.url'));
      return;
    }

    const payload = {
      title: title.trim(),
      content: content.replace(/^\uFEFF/, ''),
      sourceUrl: url || null,
    };

    try {
      if (isEdit && id) {
        await updateNote.mutateAsync({ id, payload });
        guard.allowLeave();
        navigation.navigate('NoteDetail', { id });
        return;
      }
      const result = await createNote.mutateAsync({ ...payload, folderId });
      guard.allowLeave();
      navigation.replace('NoteDetail', { id: result.note.id });
    } catch (caught) {
      setError(mapAuthError(caught, t));
    }
  };

  if (isEdit && noteQuery.isLoading && !noteQuery.data) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.brand} size="large" />
      </View>
    );
  }

  // Only when the note never loaded; a failed refresh keeps the form (and what was typed) on screen.
  if (isEdit && !noteQuery.data) {
    return (
      <QueryErrorView
        error={noteQuery.error}
        onRetry={() => void noteQuery.refetch()}
        retrying={noteQuery.isFetching}
        notFoundText={t('notes.notFound')}
      />
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <SectionScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.subtitle, { color: colors.muted }]}>
          {isEdit ? t('notes.editTitle') : t('notes.createSubtitle')}
        </Text>
        {isEdit && noteQuery.isError ? (
          <InlineQueryError error={noteQuery.error} notFoundText={t('notes.notFound')} />
        ) : null}

        <Text style={[styles.label, { color: colors.muted }]}>{t('notes.fields.title')}</Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.panel, borderColor: colors.line, color: colors.ink },
          ]}
          value={title}
          onChangeText={setTitle}
          placeholder={t('notes.placeholders.title')}
          placeholderTextColor={colors.muted}
        />

        <Text style={[styles.label, { color: colors.muted }]}>{t('notes.fields.content')}</Text>
        <TextInput
          multiline
          style={[
            styles.input,
            styles.area,
            { backgroundColor: colors.panel, borderColor: colors.line, color: colors.ink },
          ]}
          value={content}
          onChangeText={setContent}
          placeholder={t('notes.placeholders.content')}
          placeholderTextColor={colors.muted}
          textAlignVertical="top"
        />

        <Text style={[styles.label, { color: colors.muted }]}>{t('notes.fields.sourceUrl')}</Text>
        <Text style={[styles.hint, { color: colors.muted }]}>{t('notes.fields.sourceHint')}</Text>
        <TextInput
          autoCapitalize="none"
          keyboardType="url"
          style={[
            styles.input,
            { backgroundColor: colors.panel, borderColor: colors.line, color: colors.ink },
          ]}
          value={sourceUrl}
          onChangeText={setSourceUrl}
          placeholder={t('notes.placeholders.sourceUrl')}
          placeholderTextColor={colors.muted}
        />

        {isEdit ? null : (
          <NoteFolderPicker value={folderId} onChange={setFolderId} disabled={createNote.isPending} />
        )}

        {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}

        <AppButton
          label={isEdit ? t('notes.saveChanges') : t('notes.save')}
          loading={createNote.isPending || updateNote.isPending}
          onPress={() => void onSubmit()}
        />
      </SectionScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  centered: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  content: { gap: 10, padding: 20, paddingBottom: 40 },
  subtitle: { fontFamily: fonts.regular, fontSize: 14 },
  label: { fontSize: 13, fontFamily: fonts.semibold, marginTop: 4 },
  hint: { fontFamily: fonts.regular, fontSize: 12 },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  area: { minHeight: 180 },
});
