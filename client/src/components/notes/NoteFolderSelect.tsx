import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/Select';
import { useNoteFolders } from '@/features/notes/useNotes';

type NoteFolderSelectProps = {
  /** null = no folder. */
  value: string | null;
  onChange: (folderId: string | null) => void;
  disabled?: boolean;
};

/** Picks the folder a note lives in. Renders nothing until the user has a folder. */
export function NoteFolderSelect({ value, onChange, disabled }: NoteFolderSelectProps) {
  const { t } = useTranslation();
  const { data: folders = [] } = useNoteFolders();
  if (folders.length === 0) return null;
  return (
    <Select
      label={t('notes.folders.label')}
      value={value ?? ''}
      disabled={disabled}
      variant="menu"
      onChange={(event) => onChange(event.target.value || null)}
      options={[
        { value: '', label: t('notes.folders.none') },
        ...folders.map((folder) => ({ value: folder.id, label: folder.name })),
      ]}
    />
  );
}
