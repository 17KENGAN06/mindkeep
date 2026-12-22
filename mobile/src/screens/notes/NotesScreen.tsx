import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PullRefreshControl } from '../../components/PullRefreshControl';
import { SectionScrollView } from '../../components/SectionScrollView';
import { ResponsiveGrid } from '../../components/ResponsiveGrid';
import { WIDE_CONTENT_MAX_WIDTH, useLayout } from '../../components/layout';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { AppButton, ChoiceChip } from '../../components/ui';
import { useNotes } from '../../features/notes/useNotes';
import { ThoughtComposer } from '../../features/notes/ThoughtComposer';
import { NoteFolderBar, type FolderFilter } from '../../features/notes/NoteFolderBar';
import { useRefreshOnFocus } from '../../features/sync/useRefreshOnFocus';
import { useTheme } from '../../features/theme/useTheme';
import type { AppLanguage } from '../../i18n';
import type { MoreStackParamList } from '../../navigation/types';
import type { NoteKind, NotesQuery } from '../../types/note';
import { formatDate } from '../../utils/date';
import { fonts } from '../../config/fonts';
import { DiaryTabs } from '../../features/diary/DiaryTabs';
import { TourTarget } from '../../features/aiSetup/TourTarget';

export function NotesScreen() {
  const { t, i18n } = useTranslation();
  useRefreshOnFocus('notes');
  const { colors } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const layout = useLayout();
  const columns = layout.isWide ? 3 : layout.isTablet ? 2 : 1;
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [sort, setSort] = useState<NonNullable<NotesQuery['sort']>>('newest');
  // Like the site: all notes, only thoughts, or only pages.
  const [kind, setKind] = useState<'all' | NoteKind>('all');
  // '' = all notes, 'none' = outside folders, otherwise a folder id.
  const [folder, setFolder] = useState<FolderFilter>('');
  const folderId = folder && folder !== 'none' ? folder : null;

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const query = useMemo(
    () => ({
      search: debounced || undefined,
      sort,
      kind: kind === 'all' ? undefined : kind,
      folder: folder || undefined,
    }),
    [debounced, sort, kind, folder],
  );

  const notesQuery = useNotes(query);
  const notes = notesQuery.data ?? [];
  const empty = !notesQuery.isLoading && !notesQuery.isError && notes.length === 0;
  const noMatches = empty && Boolean(query.search);

  return (
    <SectionScrollView
      maxContentWidth={layout.isWide ? WIDE_CONTENT_MAX_WIDTH : undefined}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <PullRefreshControl
          busy={notesQuery.isRefetching && !notesQuery.isLoading}
          onRefresh={() => void notesQuery.refetch()}
          tintColor={colors.brand}
        />
      }
    >
      <DiaryTabs active="Notes" />
      <Text style={[styles.subtitle, { color: colors.muted }]}>{t('notes.subtitle')}</Text>
      <TourTarget id="notes-folders">
        <NoteFolderBar value={folder} onChange={setFolder} />
      </TourTarget>
      <TourTarget id="notes-thought">
        <ThoughtComposer folderId={folderId} />
      </TourTarget>
      <TourTarget id="notes-page">
        <AppButton variant="secondary" label={t('notes.create')} onPress={() => navigation.navigate('NoteCreate', folderId ? { folderId } : undefined)} />
      </TourTarget>

      <TourTarget id="notes-search" style={styles.searchBlock}>
      <TextInput
        style={[
          styles.input,
          { backgroundColor: colors.panel, borderColor: colors.line, color: colors.ink },
        ]}
        value={search}
        onChangeText={setSearch}
        placeholder={t('notes.searchPlaceholder')}
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
      />

      <View style={styles.sortRow}>
        {(['all', 'snippet', 'page'] as const).map((option) => (
          <ChoiceChip
            key={option}
            label={t(`notes.kind.${option}`)}
            selected={kind === option}
            onPress={() => setKind(option)}
          />
        ))}
      </View>

      <View style={styles.sortRow}>
        {(['newest', 'oldest'] as const).map((option) => {
          return (
            <ChoiceChip
              key={option}
              label={option === 'newest' ? t('notes.sortNewest') : t('notes.sortOldest')}
              selected={sort === option}
              onPress={() => setSort(option)}
            />
          );
        })}
      </View>
      </TourTarget>

      {notesQuery.isLoading && !notesQuery.data ? (
        <ActivityIndicator color={colors.brand} style={styles.loader} />
      ) : null}
      {notesQuery.isError ? (
        <Text style={{ color: colors.danger }}>{t('auth.errors.generic')}</Text>
      ) : null}

      {empty ? (
        <View style={[styles.empty, { backgroundColor: colors.panel, borderColor: colors.line }]}>
          <Text style={[styles.emptyTitle, { color: colors.ink }]}>
            {noMatches ? t('notes.emptySearchTitle') : t('notes.emptyTitle')}
          </Text>
          <Text style={[styles.emptyBody, { color: colors.muted }]}>
            {noMatches ? t('notes.emptySearchDescription') : t('notes.emptyDescription')}
          </Text>
        </View>
      ) : null}

      {notes.length > 0 ? (
        <ResponsiveGrid columns={columns}>
          {notes.map((note) => (
            <Pressable accessibilityRole="button"
              key={note.id}
              onPress={() => navigation.navigate('NoteDetail', { id: note.id })}
              style={[
                styles.card,
                columns > 1 && styles.cardInGrid,
                { backgroundColor: colors.panel, borderColor: colors.line },
              ]}
            >
              {/* A thought has no title: its text is the card. */}
              {note.title ? (
                <Text style={[styles.cardTitle, { color: colors.ink }]} numberOfLines={1}>
                  {note.title}
                </Text>
              ) : null}
              <Text
                style={[
                  styles.cardBody,
                  note.title ? { color: colors.muted } : [styles.thoughtBody, { color: colors.ink }],
                ]}
                numberOfLines={note.title ? 3 : 5}
              >
                {note.content}
              </Text>
              <Text style={[styles.meta, { color: colors.muted }]}>{formatDate(note.updatedAt, language)}</Text>
            </Pressable>
          ))}
        </ResponsiveGrid>
      ) : null}
    </SectionScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, padding: 20, paddingBottom: 40 },
  subtitle: { fontFamily: fonts.regular, fontSize: 14 },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sortRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  searchBlock: { gap: 12 },
  loader: { marginTop: 16 },
  empty: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  emptyTitle: { fontSize: 16, fontFamily: fonts.bold },
  emptyBody: { fontFamily: fonts.regular, fontSize: 14, marginTop: 6 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  // Cards in one grid row share the tallest card's height.
  cardInGrid: { flexGrow: 1 },
  cardTitle: { fontSize: 16, fontFamily: fonts.bold },
  cardBody: { fontFamily: fonts.regular, fontSize: 14, marginTop: 6 },
  thoughtBody: { fontSize: 15, lineHeight: 21, marginTop: 0 },
  meta: { fontFamily: fonts.regular, fontSize: 12, marginTop: 10 },
});
