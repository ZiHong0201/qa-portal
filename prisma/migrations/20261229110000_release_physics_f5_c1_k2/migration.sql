-- Releases the four Form 5 Physics Chapter 1 Paper 2 Trial Sets, on Hong's word.
-- Same as pressing Release on each set, without the phone pop-ups: students
-- see them in the badge and on their new sets page. A set that a teacher has
-- already released keeps its own release time.
UPDATE "QuestionSet"
SET "isReleased" = 1,
    "releasedAt" = strftime('%Y-%m-%dT%H:%M:%f+00:00', 'now'),
    "updatedAt" = strftime('%Y-%m-%dT%H:%M:%f+00:00', 'now')
WHERE "id" IN ('f5c1k2-a1', 'f5c1k2-a2', 'f5c1k2-b1', 'f5c1k2-c1')
  AND "isReleased" = 0;
