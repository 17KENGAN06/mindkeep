import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { noteFoldersApi, notesApi } from '../../api/notes';
import { touchPlanUsage } from '../billing/planLimit';
import type { NotePayload, NotesQuery } from '../../types/note';

const notesKey = ['notes'] as const;
const foldersKey = ['note-folders'] as const;

export function useNotes(params: NotesQuery = {}, enabled = true) {
  return useQuery({
    queryKey: [...notesKey, 'list', params],
    enabled,
    queryFn: async () => {
      const response = await notesApi.list(params);
      return response.notes;
    },
  });
}

export function useNote(id: string | undefined) {
  return useQuery({
    queryKey: [...notesKey, id],
    enabled: Boolean(id),
    queryFn: async () => {
      const response = await notesApi.getById(id!);
      return response.note;
    },
  });
}

export function useCreateNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: NotePayload) => notesApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notesKey });
      void queryClient.invalidateQueries({ queryKey: foldersKey });
      touchPlanUsage(queryClient);
    },
  });
}

export function useUpdateNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<NotePayload> }) =>
      notesApi.update(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notesKey });
      void queryClient.invalidateQueries({ queryKey: foldersKey });
    },
  });
}

export function useDeleteNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notesApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notesKey });
      void queryClient.invalidateQueries({ queryKey: foldersKey });
    },
  });
}

/** The user's note folders, A–Z, with note counts. */
export function useNoteFolders(enabled = true) {
  return useQuery({
    queryKey: foldersKey,
    enabled,
    queryFn: async () => (await noteFoldersApi.list()).folders,
  });
}

function useFolderMutation<T, R>(fn: (input: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: foldersKey });
      void queryClient.invalidateQueries({ queryKey: notesKey });
    },
  });
}

export function useCreateNoteFolder() {
  return useFolderMutation((name: string) => noteFoldersApi.create(name));
}

export function useRenameNoteFolder() {
  return useFolderMutation(({ id, name }: { id: string; name: string }) => noteFoldersApi.rename(id, name));
}

export function useDeleteNoteFolder() {
  return useFolderMutation((id: string) => noteFoldersApi.remove(id));
}
