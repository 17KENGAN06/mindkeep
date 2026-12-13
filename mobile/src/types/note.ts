export type NoteKind = 'page' | 'snippet';

export type Note = {
  id: string;
  kind?: NoteKind;
  title: string;
  content: string;
  sourceUrl: string | null;
  /** The folder it is sorted into; null = none. */
  folderId?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NotePayload = {
  /** "snippet" = a thought without a title. Omitted = a page. */
  kind?: NoteKind;
  title: string;
  content: string;
  sourceUrl?: string | null;
  folderId?: string | null;
};

export type NotesQuery = {
  search?: string;
  sort?: 'newest' | 'oldest';
  /** Only thoughts (snippet) or only pages. Omitted = both. */
  kind?: NoteKind;
  /** A folder id, or 'none' for notes outside folders. */
  folder?: string;
};

export type NoteFolder = {
  id: string;
  name: string;
  noteCount: number;
};
