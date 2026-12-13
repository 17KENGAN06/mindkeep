import { prisma } from '@/config/prisma.js';
import type {
  CreateNoteInput,
  ListNotesQuery,
  UpdateNoteInput,
} from '@/validations/note.schemas.js';
import { requireDeleted, requireOwned } from '@/utils/owned.js';
import { assertCreateLimit, freeVisibleIds, idIn } from '@/services/entitlements.service.js';
import { noteFolderService } from '@/services/noteFolder.service.js';

export class NoteService {
  async list(userId: string, query: ListNotesQuery) {
    const search = query.search?.trim();
    const visibleIds = await freeVisibleIds(userId, 'notes');

    return prisma.note.findMany({
      where: {
        userId,
        ...idIn(visibleIds),
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: 'insensitive' } },
                { content: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...(query.kind ? { kind: query.kind } : {}),
        ...(query.folder ? { folderId: query.folder === 'none' ? null : query.folder } : {}),
      },
      orderBy: { createdAt: query.sort === 'oldest' ? 'asc' : 'desc' },
    });
  }

  async getById(userId: string, id: string) {
    return requireOwned(
      await prisma.note.findFirst({
        where: { id, userId },
      }),
      'Note not found',
      'NOTE_NOT_FOUND',
    );
  }

  async create(userId: string, input: CreateNoteInput) {
    await assertCreateLimit(userId, 'notes');
    if (input.folderId) await noteFolderService.requireOwnedFolder(userId, input.folderId);
    return prisma.note.create({
      data: {
        kind: input.kind,
        title: input.title,
        content: input.content,
        sourceUrl: input.sourceUrl,
        folderId: input.folderId,
        userId,
      },
    });
  }

  async update(userId: string, id: string, input: UpdateNoteInput) {
    const existing = await this.getById(userId, id);
    const snippet = existing.kind === 'snippet';
    if (input.folderId) await noteFolderService.requireOwnedFolder(userId, input.folderId);

    return prisma.note.update({
      where: { id },
      data: {
        ...(snippet || input.title === undefined ? {} : { title: input.title }),
        ...(input.content !== undefined ? { content: input.content } : {}),
        ...(snippet ? {} : input.sourceUrl !== undefined ? { sourceUrl: input.sourceUrl } : {}),
        ...(input.folderId !== undefined ? { folderId: input.folderId } : {}),
      },
    });
  }

  async remove(userId: string, id: string) {
    const result = await prisma.note.deleteMany({ where: { id, userId } });
    requireDeleted(result.count, 'Note not found', 'NOTE_NOT_FOUND');
    return { success: true };
  }
}

export const noteService = new NoteService();
