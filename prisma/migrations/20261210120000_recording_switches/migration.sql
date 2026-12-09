-- An admin can switch a single class recording off, hiding it from students.
ALTER TABLE "ClassRecording" ADD COLUMN "enabled" BOOLEAN NOT NULL DEFAULT true;
