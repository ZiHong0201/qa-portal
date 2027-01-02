-- Releases the six Form 3 Science Chapter 1 skin, tongue and nose sets, on
-- Hong's word. Same as pressing Release on each set, without the phone
-- pop-ups: students see them in the badge and on their new sets page. A set
-- that a teacher has already released keeps its own release time.
UPDATE "QuestionSet"
SET "isReleased" = 1,
    "releasedAt" = strftime('%Y-%m-%dT%H:%M:%f+00:00', 'now'),
    "updatedAt" = strftime('%Y-%m-%dT%H:%M:%f+00:00', 'now')
WHERE "id" IN (
  'f3c1senses-skin', 'f3c1senses-tongue', 'f3c1senses-nose',
  'f3c1senses-skin-b', 'f3c1senses-tongue-b', 'f3c1senses-nose-b'
)
  AND "isReleased" = 0;
