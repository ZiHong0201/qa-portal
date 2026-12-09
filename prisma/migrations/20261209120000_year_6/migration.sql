-- Rename the grade "Grade 6" to "Year 6".
--
-- Grades are referenced by name rather than by id across the portal, so every
-- column that stores a grade name moves with the master-data row. The row's
-- id ('grade_6') and its place in the order are unchanged.
UPDATE "Grade" SET "name" = 'Year 6' WHERE "name" = 'Grade 6';
UPDATE "User" SET "grade" = 'Year 6' WHERE "grade" = 'Grade 6';
UPDATE "QuestionSetGrade" SET "grade" = 'Year 6' WHERE "grade" = 'Grade 6';
UPDATE "SimulationGrade" SET "grade" = 'Year 6' WHERE "grade" = 'Grade 6';
UPDATE "PastPaperGrade" SET "grade" = 'Year 6' WHERE "grade" = 'Grade 6';
UPDATE "ClassRecording" SET "grade" = 'Year 6' WHERE "grade" = 'Grade 6';
UPDATE "AccountRequest" SET "grade" = 'Year 6' WHERE "grade" = 'Grade 6';
