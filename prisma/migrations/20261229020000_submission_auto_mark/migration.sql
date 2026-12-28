-- Marking by Claude, from the button on the marking page: when it looked at
-- an answer, whether the mark is its own, and what it leaves for the teacher
-- when it is not sure. Added with ALTER TABLE, so no row is copied or dropped.

-- AlterTable
ALTER TABLE "Submission" ADD COLUMN "autoCheckedAt" DATETIME;
ALTER TABLE "Submission" ADD COLUMN "autoMarked" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Submission" ADD COLUMN "autoNote" TEXT;
