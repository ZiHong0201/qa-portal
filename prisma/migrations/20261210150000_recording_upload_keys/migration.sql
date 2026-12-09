-- Teachers' keys for sending recordings in, and who sent each recording.

-- CreateTable
CREATE TABLE "RecordingUploadKey" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "teacherId" TEXT NOT NULL,
    "centreId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "hint" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" DATETIME,
    "revokedAt" DATETIME,
    CONSTRAINT "RecordingUploadKey_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RecordingUploadKey_centreId_fkey" FOREIGN KEY ("centreId") REFERENCES "Centre" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "RecordingUploadKey_tokenHash_key" ON "RecordingUploadKey"("tokenHash");

-- CreateIndex
CREATE INDEX "RecordingUploadKey_teacherId_idx" ON "RecordingUploadKey"("teacherId");

-- Added in place rather than by rebuilding ClassRecording, as Prisma would:
-- RecordingPurchase points at it, and the rebuild drops the table.
ALTER TABLE "ClassRecording" ADD COLUMN "uploadedById" TEXT REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
