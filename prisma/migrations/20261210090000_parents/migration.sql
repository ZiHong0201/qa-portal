-- Parents: a PARENT role (no change in the database: the role column is plain
-- text), the link between a parent and their children, the parent on an
-- account request, and when each account was verified.
-- Adds only; nothing is dropped or rewritten.

-- AlterTable
ALTER TABLE "AccountRequest" ADD COLUMN "parentEmail" TEXT;
ALTER TABLE "AccountRequest" ADD COLUMN "parentName" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "verifiedAt" DATETIME;

-- CreateTable
CREATE TABLE "ParentChild" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "parentId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ParentChild_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ParentChild_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ParentChild_studentId_idx" ON "ParentChild"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "ParentChild_parentId_studentId_key" ON "ParentChild"("parentId", "studentId");

-- Accounts already in use count as verified from when they were made. Left
-- unverified: anyone still on a password staff gave them, and anyone sent a
-- link to set one who has never used any link (an approved student who has
-- not opened the approval email yet).
UPDATE "User" SET "verifiedAt" = "createdAt"
WHERE "mustChangePassword" = 0
  AND NOT (
    EXISTS (SELECT 1 FROM "PasswordResetToken" t WHERE t."userId" = "User"."id")
    AND NOT EXISTS (SELECT 1 FROM "PasswordResetToken" t WHERE t."userId" = "User"."id" AND t."usedAt" IS NOT NULL)
  );
