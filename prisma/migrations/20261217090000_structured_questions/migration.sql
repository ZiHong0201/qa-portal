-- Structured questions (SPM Section A style): one intro and diagram shared by
-- several parts, each an ordinary written question answered and marked on
-- its own. Added with ALTER TABLE rather than a table rebuild, so existing
-- questions and the answers that point at them are never copied or dropped.

-- CreateTable
CREATE TABLE "QuestionStem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "body" TEXT NOT NULL DEFAULT '',
    "diagramUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "questionSetId" TEXT NOT NULL,
    CONSTRAINT "QuestionStem_questionSetId_fkey" FOREIGN KEY ("questionSetId") REFERENCES "QuestionSet" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "QuestionStem_questionSetId_idx" ON "QuestionStem"("questionSetId");

-- AlterTable
ALTER TABLE "Question" ADD COLUMN "stemId" TEXT REFERENCES "QuestionStem" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Question" ADD COLUMN "partLabel" TEXT;

-- CreateIndex
CREATE INDEX "Question_stemId_idx" ON "Question"("stemId");
