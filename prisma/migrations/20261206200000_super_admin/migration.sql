-- The portal owner's account: an admin the centres' own staff never see or act on.
ALTER TABLE "User" ADD COLUMN "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false;

-- There is one, and it is this account. It is an admin, so like every admin it
-- keeps no teaching subjects or centres: it edits every subject and sees every
-- centre. No change if the account does not exist yet.
UPDATE "User" SET "isSuperAdmin" = true, "role" = 'ADMIN' WHERE "email" = 'zihong97@gmail.com';
DELETE FROM "TeacherSubject" WHERE "teacherId" IN (SELECT "id" FROM "User" WHERE "isSuperAdmin" = true);
DELETE FROM "TeacherCentre" WHERE "teacherId" IN (SELECT "id" FROM "User" WHERE "isSuperAdmin" = true);
