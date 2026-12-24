-- Every objective (multiple choice) question is now worth 1 mark, as in the
-- SPM paper, instead of the 10 the import scripts used to give. Structured
-- and written questions keep their own marks.
--
-- Answers already given keep the marks they were awarded, the same rule as
-- editing one question's marks in /admin/sets: no student's points go down.
--
-- The marks being replaced are kept, as JSON {questionId: marks}, under one
-- PortalSetting key, so the change can be undone question by question.
INSERT OR REPLACE INTO "PortalSetting" ("key", "value")
  SELECT 'backup.mcqPoints.20261224', COALESCE(json_group_object("id", "points"), '{}')
  FROM "Question"
  WHERE "type" = 'MULTIPLE_CHOICE' AND "points" <> 1;

UPDATE "Question" SET "points" = 1
  WHERE "type" = 'MULTIPLE_CHOICE' AND "points" <> 1;
