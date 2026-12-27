-- The recording's video in Google Drive, played inside the portal. Added with
-- ALTER TABLE, so no row is copied or dropped. Every existing recording stays
-- null: it keeps opening in Zoom as before.

-- AlterTable
ALTER TABLE "ClassRecording" ADD COLUMN "driveFileId" TEXT;
