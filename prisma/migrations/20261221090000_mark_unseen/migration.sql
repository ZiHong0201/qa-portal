-- Whether the student has seen a marked answer yet: set when a teacher marks
-- it, cleared when the student opens their marked answers. Added with ALTER
-- TABLE, so no existing answer is copied or dropped.

-- AlterTable
ALTER TABLE "Submission" ADD COLUMN "markUnseen" BOOLEAN NOT NULL DEFAULT false;

-- Answers already marked before this existed were never announced to the
-- student, so they count as new once, the first time the badge shows.
UPDATE "Submission" SET "markUnseen" = true WHERE "reviewedAt" IS NOT NULL;

-- CreateIndex
CREATE INDEX "Submission_studentId_markUnseen_idx" ON "Submission"("studentId", "markUnseen");
