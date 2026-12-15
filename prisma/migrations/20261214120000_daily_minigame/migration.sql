-- Daily minigame: one play per student per Malaysian day, unlocked by answering questions.
CREATE TABLE "MinigamePlay" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "score" INTEGER,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    CONSTRAINT "MinigamePlay_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "MinigamePlay_studentId_day_key" ON "MinigamePlay"("studentId", "day");
