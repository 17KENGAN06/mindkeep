import { apiClient } from '@/api/client';
import type { Note, NoteFolder } from '@/types/note';

export type NotePayload = {
  kind?: 'page' | 'snippet';
  title: string;
  content: string;
  sourceUrl?: string | null;
  folderId?: string | null;
};

export type NotesQuery = {
  search?: string;
  sort?: 'newest' | 'oldest';
  kind?: 'page' | 'snippet';
  /** A folder id, or 'none' for notes outside folders. */
  folder?: string;
};

function toQuery(params: NotesQuery): string {
  const searchParams = new URLSearchParams();
  if (params.search) searchParams.set('search', params.search);
  if (params.sort) searchParams.set('sort', params.sort);
  if (params.kind) searchParams.set('kind', params.kind);
  if (params.folder) searchParams.set('folder', params.folder);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export const notesApi = {
  list: (params: NotesQuery = {}) =>
    apiClient.get<{ notes: Note[] }>(`/api/notes${toQuery(params)}`),
  getById: (id: string) => apiClient.get<{ note: Note }>(`/api/notes/${id}`),
  create: (payload: NotePayload) => apiClient.post<{ note: Note }>('/api/notes', payload),
  update: (id: string, payload: Partial<NotePayload>) =>
    apiClient.patch<{ note: Note }>(`/api/notes/${id}`, payload),
  remove: (id: string) => apiClient.delete<{ success: boolean }>(`/api/notes/${id}`),
};

export const noteFoldersApi = {
  list: () => apiClient.get<{ folders: NoteFolder[] }>('/api/note-folders'),
  create: (name: string) => apiClient.post<{ folder: NoteFolder }>('/api/note-folders', { name }),
  rename: (id: string, name: string) =>
    apiClient.patch<{ folder: NoteFolder }>(`/api/note-folders/${id}`, { name }),
  remove: (id: string) => apiClient.delete<{ success: boolean }>(`/api/note-folders/${id}`),
};
