-- A set can be listed for students but locked until a teacher releases it.
-- Every existing set stays open (default true), so nothing changes for students
-- until a teacher holds a set back.
ALTER TABLE "QuestionSet" ADD COLUMN "isReleased" BOOLEAN NOT NULL DEFAULT true;
