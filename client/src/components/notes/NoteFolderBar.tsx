import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Folder, FolderPlus, Pencil, Trash2 } from 'lucide-react';
import { ApiError } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import {
  useCreateNoteFolder,
  useDeleteNoteFolder,
  useNoteFolders,
  useRenameNoteFolder,
} from '@/features/notes/useNotes';

/** '' = all notes, 'none' = notes outside folders, otherwise a folder id. */
export type FolderFilter = string;

type NoteFolderBarProps = {
  value: FolderFilter;
  onChange: (value: FolderFilter) => void;
};

const chip = (selected: boolean) =>
  `inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-medium transition touch-manipulation ${
    selected ? 'bg-brand-500 text-on-brand' : 'bg-surface text-ink ring-1 ring-line hover:ring-brand-400'
  }`;

/**
 * The user's own sections for notes ("Just thoughts", "Project ideas"): pick one to filter,
 * add a folder, rename or delete the selected one (its notes stay, without a folder).
 */
export function NoteFolderBar({ value, onChange }: NoteFolderBarProps) {
  const { t } = useTranslation();
  const { data: folders = [] } = useNoteFolders();
  const createFolder = useCreateNoteFolder();
  const renameFolder = useRenameNoteFolder();
  const deleteFolder = useDeleteNoteFolder();
  const [mode, setMode] = useState<'idle' | 'create' | 'rename'>('idle');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const selected = folders.find((folder) => folder.id === value);

  const errorText = (caught: unknown) => {
    if (caught instanceof ApiError && caught.code === 'NOTE_FOLDER_EXISTS') return t('notes.folders.exists');
    if (caught instanceof ApiError && caught.code === 'NOTE_FOLDER_LIMIT') return t('notes.folders.limit');
    return t('auth.errors.generic');
  };

  const close = () => {
    setMode('idle');
    setName('');
    setError(undefined);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setError(undefined);
    try {
      if (mode === 'rename' && selected) {
        await renameFolder.mutateAsync({ id: selected.id, name: trimmed });
      } else {
        const result = await createFolder.mutateAsync(trimmed);
        onChange((result as { folder: { id: string } }).folder.id);
      }
      close();
    } catch (caught) {
      setError(errorText(caught));
    }
  };

  const busy = createFolder.isPending || renameFolder.isPending;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={chip(value === '')} onClick={() => onChange('')}>
          {t('notes.folders.all')}
        </button>
        {folders.map((folder) => (
          <button
            key={folder.id}
            type="button"
            className={chip(value === folder.id)}
            onClick={() => onChange(folder.id)}
          >
            <Folder className="h-4 w-4" aria-hidden />
            {folder.name}
            <span className="text-xs opacity-70">{folder.noteCount}</span>
          </button>
        ))}
        {folders.length > 0 ? (
          <button type="button" className={chip(value === 'none')} onClick={() => onChange('none')}>
            {t('notes.folders.none')}
          </button>
        ) : null}
        <button
          type="button"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-brand-500 border border-dashed border-line transition hover:border-brand-400"
          onClick={() => {
            setMode('create');
            setName('');
            setError(undefined);
          }}
        >
          <FolderPlus className="h-4 w-4" aria-hidden />
          {t('notes.folders.add')}
        </button>
        {selected && mode === 'idle' ? (
          <span className="ml-auto flex gap-1">
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted transition hover:bg-surface hover:text-ink"
              aria-label={t('notes.folders.rename')}
              title={t('notes.folders.rename')}
              onClick={() => {
                setMode('rename');
                setName(selected.name);
                setError(undefined);
              }}
            >
              <Pencil className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted transition hover:bg-surface hover:text-ink"
              aria-label={t('notes.folders.delete')}
              title={t('notes.folders.delete')}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </button>
          </span>
        ) : null}
      </div>

      {mode !== 'idle' ? (
        <form className="flex flex-col gap-2 sm:flex-row sm:items-center" onSubmit={(event) => void submit(event)}>
          <input
            autoFocus
            value={name}
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
            placeholder={t('notes.folders.namePlaceholder')}
            aria-label={t('notes.folders.label')}
            className="min-h-11 flex-1 rounded-2xl bg-surface px-4 text-base text-ink ring-1 ring-line outline-none focus:ring-2 focus:ring-brand-400"
          />
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={close} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" isLoading={busy} disabled={busy || !name.trim()}>
              {mode === 'rename' ? t('notes.folders.rename') : t('notes.folders.create')}
            </Button>
          </div>
        </form>
      ) : null}
      <ErrorMessage message={error} />

      <ConfirmDialog
        open={confirmDelete && Boolean(selected)}
        title={t('notes.folders.delete')}
        description={t('notes.folders.deleteConfirm', { name: selected?.name ?? '' })}
        confirmLabel={t('notes.folders.delete')}
        cancelLabel={t('common.cancel')}
        isLoading={deleteFolder.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          if (!selected) return;
          void deleteFolder.mutateAsync(selected.id).then(
            () => {
              setConfirmDelete(false);
              onChange('');
            },
            () => setConfirmDelete(false),
          );
        }}
      />
    </div>
  );
}
