import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma.js';
import { AppError } from '@/utils/AppError.js';
import { requireDeleted, requireOwned } from '@/utils/owned.js';
import {
  MAX_FOLDERS,
  type CreateNoteFolderInput,
  type UpdateNoteFolderInput,
} from '@/validations/noteFolder.schemas.js';

function duplicateName(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw new AppError('A folder with this name already exists', {
      statusCode: 409,
      code: 'NOTE_FOLDER_EXISTS',
    });
  }
  throw error;
}

export class NoteFolderService {
  /** The user's folders, A–Z, each with how many notes it holds. */
  async list(userId: string) {
    const folders = await prisma.noteFolder.findMany({
      where: { userId },
      orderBy: { name: 'asc' },
      include: { _count: { select: { notes: true } } },
    });
    return folders.map(({ _count, ...folder }) => ({ ...folder, noteCount: _count.notes }));
  }

  async create(userId: string, input: CreateNoteFolderInput) {
    const count = await prisma.noteFolder.count({ where: { userId } });
    if (count >= MAX_FOLDERS) {
      throw new AppError('Folder limit reached', {
        statusCode: 400,
        code: 'NOTE_FOLDER_LIMIT',
        details: { limit: MAX_FOLDERS },
      });
    }
    try {
      const folder = await prisma.noteFolder.create({ data: { name: input.name, userId } });
      return { ...folder, noteCount: 0 };
    } catch (error) {
      return duplicateName(error);
    }
  }

  async update(userId: string, id: string, input: UpdateNoteFolderInput) {
    await this.requireOwnedFolder(userId, id);
    try {
      return await prisma.noteFolder.update({ where: { id }, data: { name: input.name } });
    } catch (error) {
      return duplicateName(error);
    }
  }

  /** Deletes the folder only: its notes stay, without a folder. */
  async remove(userId: string, id: string) {
    const result = await prisma.noteFolder.deleteMany({ where: { id, userId } });
    requireDeleted(result.count, 'Folder not found', 'NOTE_FOLDER_NOT_FOUND');
    return { success: true };
  }

  async requireOwnedFolder(userId: string, id: string) {
    return requireOwned(
      await prisma.noteFolder.findFirst({ where: { id, userId } }),
      'Folder not found',
      'NOTE_FOLDER_NOT_FOUND',
    );
  }
}

export const noteFolderService = new NoteFolderService();
