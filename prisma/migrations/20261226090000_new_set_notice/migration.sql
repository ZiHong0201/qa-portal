-- Tells students about newly released sets: when a set was released, and when
-- the student last looked at their new sets. Added with ALTER TABLE, so no row
-- is copied or dropped. Sets released before this stay null and are never
-- announced.

-- AlterTable
ALTER TABLE "QuestionSet" ADD COLUMN "releasedAt" DATETIME;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "setsSeenAt" DATETIME;
