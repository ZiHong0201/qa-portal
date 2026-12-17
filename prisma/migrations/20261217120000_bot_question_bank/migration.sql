-- Quiz-bot questions written ahead of time, each modelled on a real exam
-- question and reusing its diagram.
CREATE TABLE "BotBankQuestion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ref" TEXT NOT NULL,
    "bot" TEXT NOT NULL,
    "chapter" TEXT NOT NULL,
    "sourceId" TEXT,
    "topic" TEXT,
    "body" TEXT NOT NULL,
    "choices" TEXT NOT NULL,
    "correctIndex" INTEGER NOT NULL,
    "explanation" TEXT NOT NULL,
    "diagramUrl" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "BotBankQuestion_ref_key" ON "BotBankQuestion"("ref");
CREATE INDEX "BotBankQuestion_bot_chapter_idx" ON "BotBankQuestion"("bot", "chapter");

-- A served question's exam diagram, and the bank question it came from.
ALTER TABLE "BotQuestion" ADD COLUMN "diagramUrl" TEXT;
ALTER TABLE "BotQuestion" ADD COLUMN "bankId" TEXT;
CREATE INDEX "BotQuestion_studentId_bankId_idx" ON "BotQuestion"("studentId", "bankId");
