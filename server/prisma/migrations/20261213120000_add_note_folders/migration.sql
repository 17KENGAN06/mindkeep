-- Note folders: a user's own sections for sorting notes and thoughts.
-- Additive only: a new table and a nullable column; existing notes stay without a folder.
CREATE TABLE "NoteFolder" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NoteFolder_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "NoteFolder_userId_name_key" ON "NoteFolder"("userId", "name");
CREATE INDEX "NoteFolder_userId_idx" ON "NoteFolder"("userId");

ALTER TABLE "NoteFolder" ADD CONSTRAINT "NoteFolder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Note" ADD COLUMN "folderId" TEXT;
CREATE INDEX "Note_userId_folderId_idx" ON "Note"("userId", "folderId");
ALTER TABLE "Note" ADD CONSTRAINT "Note_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "NoteFolder"("id") ON DELETE SET NULL ON UPDATE CASCADE;
