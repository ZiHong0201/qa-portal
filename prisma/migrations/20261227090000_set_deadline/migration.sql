-- When a set is due. Added with ALTER TABLE, so no row is copied or dropped.
-- Every existing set stays null: no deadline.

-- AlterTable
ALTER TABLE "QuestionSet" ADD COLUMN "dueAt" DATETIME;
