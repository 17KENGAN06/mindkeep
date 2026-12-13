export type Note = {
  id: string;
  kind?: 'page' | 'snippet';
  title: string;
  content: string;
  sourceUrl: string | null;
  /** The folder it is sorted into; null = none. */
  folderId?: string | null;
  userId: string;
  createdAt: string;
  updatedAt: string;
};

export function isSnippetNote(note: Pick<Note, 'kind'>): boolean {
  return note.kind === 'snippet';
}

export type NoteFolder = {
  id: string;
  name: string;
  noteCount: number;
  createdAt: string;
  updatedAt: string;
};
