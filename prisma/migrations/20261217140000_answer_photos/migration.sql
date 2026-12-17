-- Photo answers: a written question can ask for a photo of the student's
-- working on paper (Maths solutions), typed text, or both. Photos live in
-- Blob storage; this table only records where, and when each may be deleted
-- (a month after marking). Added with ALTER TABLE rather than a table
-- rebuild, so existing questions and answers are never copied or dropped.

-- AlterTable
ALTER TABLE "Question" ADD COLUMN "answerMode" TEXT NOT NULL DEFAULT 'TEXT';

-- CreateTable
CREATE TABLE "SubmissionPhoto" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "url" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleteAfter" DATETIME,
    "submissionId" TEXT,
    CONSTRAINT "SubmissionPhoto_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "Submission" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "SubmissionPhoto_submissionId_idx" ON "SubmissionPhoto"("submissionId");

-- CreateIndex
CREATE INDEX "SubmissionPhoto_deleteAfter_idx" ON "SubmissionPhoto"("deleteAfter");

-- CreateIndex: the marking page's "oldest pending answers" query.
CREATE INDEX "Submission_status_createdAt_idx" ON "Submission"("status", "createdAt");
