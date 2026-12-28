-- A photo of a whole question's answers is now shared by the answers to its
-- parts. Deleting one looks up the others by url first. Adds an index only.
CREATE INDEX IF NOT EXISTS "SubmissionPhoto_url_idx" ON "SubmissionPhoto"("url");
