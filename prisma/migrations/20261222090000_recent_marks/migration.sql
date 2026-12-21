-- The marking page lists the answers marked most recently, so a teacher can
-- put a wrong mark right. Without this it would read every answer ever marked
-- to find the newest few. An index only: no row is changed.

-- CreateIndex
CREATE INDEX "Submission_reviewedAt_idx" ON "Submission"("reviewedAt");
