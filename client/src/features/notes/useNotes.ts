import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { noteFoldersApi, notesApi, type NotePayload, type NotesQuery } from '@/api/notes';
import { touchPlanUsage } from '@/features/billing/planLimit';

export function useNotes(params: NotesQuery = {}) {
  return useQuery({
    queryKey: ['notes', params],
    queryFn: async () => {
      const response = await notesApi.list(params);
      return response.notes;
    },
  });
}

export function useNote(id: string | undefined) {
  return useQuery({
    queryKey: ['notes', id],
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
      void queryClient.invalidateQueries({ queryKey: ['notes'] });
      void queryClient.invalidateQueries({ queryKey: ['note-folders'] });
      touchPlanUsage(queryClient);
    },
  });
}

export function useUpdateNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<NotePayload> }) =>
      notesApi.update(id, payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['notes'] });
      void queryClient.invalidateQueries({ queryKey: ['notes', variables.id] });
      void queryClient.invalidateQueries({ queryKey: ['note-folders'] });
    },
  });
}

export function useDeleteNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notesApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notes'] });
      void queryClient.invalidateQueries({ queryKey: ['note-folders'] });
      touchPlanUsage(queryClient);
    },
  });
}

/** The user's note folders, A–Z, with note counts. */
export function useNoteFolders() {
  return useQuery({
    queryKey: ['note-folders'],
    queryFn: async () => (await noteFoldersApi.list()).folders,
  });
}

function useFolderMutation<T>(fn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['note-folders'] });
      void queryClient.invalidateQueries({ queryKey: ['notes'] });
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
