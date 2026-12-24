-- When the pet's hunger bar runs down to its last block, in minutes since 1970.
ALTER TABLE "StudyPet" ADD COLUMN "hungryAt" INTEGER;
-- Every pet starts full: four blocks above the last, four hours each.
UPDATE "StudyPet" SET "hungryAt" = CAST(strftime('%s', 'now') AS INTEGER) / 60 + 960;
