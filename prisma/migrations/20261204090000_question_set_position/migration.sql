-- Teachers can arrange the order of question sets. Each set gets a position
-- among its subject's sets, lowest first. Existing sets are numbered newest
-- first, so every list looks the same as before until someone moves a set.
ALTER TABLE "QuestionSet" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

UPDATE "QuestionSet"
SET "position" = (
  SELECT COUNT(*)
  FROM "QuestionSet" AS "newer"
  WHERE "newer"."subject" = "QuestionSet"."subject"
    AND ("newer"."createdAt" > "QuestionSet"."createdAt"
      OR ("newer"."createdAt" = "QuestionSet"."createdAt" AND "newer"."id" > "QuestionSet"."id"))
);
