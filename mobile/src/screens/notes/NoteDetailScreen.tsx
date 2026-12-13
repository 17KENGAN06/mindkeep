import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SectionScrollView } from '../../components/SectionScrollView';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { InlineQueryError, QueryErrorView } from '../../components/QueryState';
import { SourceLink } from '../../components/SourceLink';
import { AppButton } from '../../components/ui';
import { useDeleteNote, useNote, useUpdateNote } from '../../features/notes/useNotes';
import { NoteFolderPicker } from '../../features/notes/NoteFolderBar';
import { usePullToRefresh } from '../../features/sync/usePullToRefresh';
import { useRefreshOnFocus } from '../../features/sync/useRefreshOnFocus';
import { useTheme } from '../../features/theme/useTheme';
import type { AppLanguage } from '../../i18n';
import type { MoreStackParamList } from '../../navigation/types';
import { formatDate } from '../../utils/date';
import { fonts } from '../../config/fonts';

export function NoteDetailScreen() {
  const { t, i18n } = useTranslation();
  useRefreshOnFocus('notes');
  const { colors } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const route = useRoute<RouteProp<MoreStackParamList, 'NoteDetail'>>();
  const noteQuery = useNote(route.params.id);
  const pull = usePullToRefresh(noteQuery);
  const deleteNote = useDeleteNote();
  const updateNote = useUpdateNote();

  const confirmDelete = () => {
    const note = noteQuery.data;
    if (!note) return;
    Alert.alert(t('notes.deleteTitle'), t('notes.deleteDescription'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          void deleteNote.mutateAsync(note.id).then(() => navigation.navigate('Notes'));
        },
      },
    ]);
  };

  if (noteQuery.isLoading && !noteQuery.data) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.brand} size="large" />
      </View>
    );
  }

  if (!noteQuery.data) {
    return (
      <QueryErrorView
        error={noteQuery.error}
        onRetry={() => void noteQuery.refetch()}
        retrying={noteQuery.isFetching}
        notFoundText={t('notes.notFound')}
      />
    );
  }

  const note = noteQuery.data;

  return (
    <SectionScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.brand} />}
    >
      {noteQuery.isError ? (
        <InlineQueryError error={noteQuery.error} notFoundText={t('notes.notFound')} />
      ) : null}
      <Text style={[styles.title, { color: colors.ink }]}>{note.title}</Text>
      <Text style={[styles.meta, { color: colors.muted }]}>
        {t('notes.updated')}: {formatDate(note.updatedAt, language)}
      </Text>
      <Text style={[styles.body, { color: colors.ink }]}>{note.content}</Text>
      {note.sourceUrl ? <SourceLink href={note.sourceUrl} /> : null}
      {/* Move the note (or thought) to another folder in one tap. */}
      <NoteFolderPicker
        value={note.folderId ?? null}
        disabled={updateNote.isPending}
        onChange={(folderId) => updateNote.mutate({ id: note.id, payload: { folderId } })}
      />

      <View style={styles.actions}>
        <AppButton
          variant="secondary"
          label={t('common.edit')}
          onPress={() => navigation.navigate('NoteEdit', { id: note.id })}
        />
        <AppButton
          variant="danger"
          label={t('common.delete')}
          loading={deleteNote.isPending}
          onPress={confirmDelete}
        />
      </View>
    </SectionScrollView>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  content: { gap: 12, padding: 20, paddingBottom: 40 },
  title: { fontSize: 26, fontFamily: fonts.display },
  meta: { fontFamily: fonts.regular, fontSize: 13 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
});
