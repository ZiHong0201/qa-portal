-- Admins now work at centres, as teachers do (TeacherCentre), and see only
-- those centres' students; the super admin alone sees every centre. The admins
-- there are today all run YH Ideal Academy, so each is given that centre. An
-- admin who already has a centre, and the super admin, are left as they are.
INSERT INTO "TeacherCentre" ("id", "teacherId", "centreId", "createdAt")
SELECT lower(hex(randomblob(16))), u."id", c."id", CURRENT_TIMESTAMP
FROM "User" u
JOIN "Centre" c ON c."name" = 'YH Ideal Academy'
WHERE u."role" = 'ADMIN'
  AND u."isSuperAdmin" = false
  AND NOT EXISTS (SELECT 1 FROM "TeacherCentre" t WHERE t."teacherId" = u."id");
