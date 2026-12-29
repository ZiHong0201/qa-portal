-- Undoing a mark used to throw away the comment the teacher had written.
-- It is kept here with the marks, and fills in the marking form again.
ALTER TABLE "Submission" ADD COLUMN "undoneMark" TEXT;
