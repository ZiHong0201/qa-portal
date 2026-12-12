-- Quiz bots: questions Claude wrote for a student, and how they answered.

-- CreateTable
CREATE TABLE "BotQuestion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "bot" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "topic" TEXT,
    "body" TEXT NOT NULL,
    "choices" TEXT NOT NULL,
    "correctIndex" INTEGER NOT NULL,
    "explanation" TEXT NOT NULL,
    "chosenIndex" INTEGER,
    "correct" BOOLEAN,
    "pointsAwarded" INTEGER NOT NULL DEFAULT 0,
    "answeredAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BotQuestion_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "BotQuestion_studentId_bot_day_idx" ON "BotQuestion"("studentId", "bot", "day");
