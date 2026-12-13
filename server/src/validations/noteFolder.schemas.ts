import { z } from 'zod';

export const MAX_FOLDER_NAME = 60;
/** Enough for any real sorting; keeps the list and the picker short. */
export const MAX_FOLDERS = 50;

const folderName = z
  .string()
  .trim()
  .min(1, 'Folder name is required')
  .max(MAX_FOLDER_NAME)
  .transform((value) => value.replace(/\s+/g, ' '));

export const createNoteFolderSchema = z.object({ name: folderName });
export const updateNoteFolderSchema = z.object({ name: folderName });

export const noteFolderIdParamsSchema = z.object({
  id: z.string().cuid('Invalid folder id'),
});

export type CreateNoteFolderInput = z.infer<typeof createNoteFolderSchema>;
export type UpdateNoteFolderInput = z.infer<typeof updateNoteFolderSchema>;
