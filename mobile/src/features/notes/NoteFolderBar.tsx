import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../api/client';
import { AppIcon } from '../../components/AppIcon';
import { AppButton, ChoiceChip } from '../../components/ui';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import {
  useCreateNoteFolder,
  useDeleteNoteFolder,
  useNoteFolders,
  useRenameNoteFolder,
} from './useNotes';

/** '' = all notes, 'none' = notes outside folders, otherwise a folder id. */
export type FolderFilter = string;

/**
 * The user's own sections for notes ("Just thoughts", "Project ideas"), like on the site: pick
 * one to filter, add a folder, rename or delete the selected one (its notes stay, without one).
 */
export function NoteFolderBar({ value, onChange }: { value: FolderFilter; onChange: (value: FolderFilter) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data: folders = [] } = useNoteFolders();
  const createFolder = useCreateNoteFolder();
  const renameFolder = useRenameNoteFolder();
  const deleteFolder = useDeleteNoteFolder();
  const [mode, setMode] = useState<'idle' | 'create' | 'rename'>('idle');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selected = folders.find((folder) => folder.id === value);
  const busy = createFolder.isPending || renameFolder.isPending;

  const close = () => {
    setMode('idle');
    setName('');
    setError(null);
  };

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed || busy) return;
    setError(null);
    try {
      if (mode === 'rename' && selected) {
        await renameFolder.mutateAsync({ id: selected.id, name: trimmed });
      } else {
        const result = await createFolder.mutateAsync(trimmed);
        onChange(result.folder.id);
      }
      close();
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : '';
      setError(
        code === 'NOTE_FOLDER_EXISTS'
          ? t('notes.folders.exists')
          : code === 'NOTE_FOLDER_LIMIT'
            ? t('notes.folders.limit')
            : t('auth.errors.generic'),
      );
    }
  };

  const askDelete = () => {
    if (!selected) return;
    Alert.alert(t('notes.folders.delete'), t('notes.folders.deleteConfirm', { name: selected.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('notes.folders.delete'),
        style: 'destructive',
        onPress: () => {
          void deleteFolder.mutateAsync(selected.id).then(() => onChange(''), () => undefined);
        },
      },
    ]);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <ChoiceChip label={t('notes.folders.all')} selected={value === ''} onPress={() => onChange('')} />
        {folders.map((folder) => (
          <ChoiceChip
            key={folder.id}
            icon="folder-outline"
            label={`${folder.name} · ${folder.noteCount}`}
            selected={value === folder.id}
            onPress={() => onChange(folder.id)}
          />
        ))}
        {folders.length > 0 ? (
          <ChoiceChip label={t('notes.folders.none')} selected={value === 'none'} onPress={() => onChange('none')} />
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setMode('create');
            setName('');
            setError(null);
          }}
          style={[styles.add, { borderColor: colors.line }]}
        >
          <AppIcon name="add" color={colors.brand} size={16} />
          <Text style={[styles.addText, { color: colors.brand }]}>{t('notes.folders.add')}</Text>
        </Pressable>
      </View>

      {selected && mode === 'idle' ? (
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('notes.folders.rename')}
            hitSlop={6}
            onPress={() => {
              setMode('rename');
              setName(selected.name);
              setError(null);
            }}
            style={styles.action}
          >
            <AppIcon name="create-outline" color={colors.muted} size={16} />
            <Text style={[styles.actionText, { color: colors.muted }]}>{t('notes.folders.rename')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('notes.folders.delete')}
            hitSlop={6}
            onPress={askDelete}
            style={styles.action}
          >
            <AppIcon name="trash-outline" color={colors.muted} size={16} />
            <Text style={[styles.actionText, { color: colors.muted }]}>{t('notes.folders.delete')}</Text>
          </Pressable>
        </View>
      ) : null}

      {mode !== 'idle' ? (
        <View style={[styles.form, { backgroundColor: colors.panel, borderColor: colors.line }]}>
          <TextInput
            autoFocus
            value={name}
            maxLength={60}
            onChangeText={setName}
            onSubmitEditing={() => void submit()}
            returnKeyType="done"
            placeholder={t('notes.folders.namePlaceholder')}
            placeholderTextColor={colors.muted}
            accessibilityLabel={t('notes.folders.label')}
            style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.line, color: colors.ink }]}
          />
          {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
          <View style={styles.formButtons}>
            <View style={styles.flex}>
              <AppButton variant="secondary" label={t('common.cancel')} onPress={close} disabled={busy} />
            </View>
            <View style={styles.flex}>
              <AppButton
                label={mode === 'rename' ? t('notes.folders.rename') : t('notes.folders.create')}
                loading={busy}
                disabled={!name.trim()}
                onPress={() => void submit()}
              />
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** Picks the folder a note lives in (editor, note page). Renders nothing until a folder exists. */
export function NoteFolderPicker({
  value,
  onChange,
  disabled,
}: {
  value: string | null;
  onChange: (folderId: string | null) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data: folders = [] } = useNoteFolders();
  if (folders.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: colors.muted }]}>{t('notes.folders.label')}</Text>
      <View style={styles.row}>
        <ChoiceChip
          label={t('notes.folders.none')}
          selected={value === null}
          disabled={disabled}
          onPress={() => onChange(null)}
        />
        {folders.map((folder) => (
          <ChoiceChip
            key={folder.id}
            icon="folder-outline"
            label={folder.name}
            selected={value === folder.id}
            disabled={disabled}
            onPress={() => onChange(folder.id)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  add: {
    alignItems: 'center',
    borderRadius: 999,
    borderStyle: 'dashed',
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 12,
  },
  addText: { fontFamily: fonts.semibold, fontSize: 14 },
  actions: { flexDirection: 'row', gap: 16 },
  action: { alignItems: 'center', flexDirection: 'row', gap: 4, minHeight: 32 },
  actionText: { fontFamily: fonts.medium, fontSize: 13 },
  form: { borderRadius: 16, borderWidth: 1, gap: 10, padding: 12 },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  error: { fontFamily: fonts.regular, fontSize: 13 },
  formButtons: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  label: { fontFamily: fonts.medium, fontSize: 13 },
});
