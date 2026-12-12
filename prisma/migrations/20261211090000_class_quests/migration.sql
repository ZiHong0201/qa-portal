-- Class quests: a shared weekly answer target for a class, and who claimed its bonus.

-- CreateTable
CREATE TABLE "ClassQuest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "grade" TEXT NOT NULL,
    "centreId" TEXT,
    "subject" TEXT,
    "weekStart" TEXT NOT NULL,
    "target" INTEGER NOT NULL,
    "bonusPoints" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT NOT NULL,
    CONSTRAINT "ClassQuest_centreId_fkey" FOREIGN KEY ("centreId") REFERENCES "Centre" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ClassQuest_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ClassQuestClaim" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "questId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClassQuestClaim_questId_fkey" FOREIGN KEY ("questId") REFERENCES "ClassQuest" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ClassQuestClaim_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ClassQuest_weekStart_idx" ON "ClassQuest"("weekStart");

-- CreateIndex
CREATE UNIQUE INDEX "ClassQuestClaim_questId_studentId_key" ON "ClassQuestClaim"("questId", "studentId");
