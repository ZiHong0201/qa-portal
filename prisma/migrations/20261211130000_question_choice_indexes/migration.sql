-- Foreign-key indexes SQLite does not create on its own: without them,
-- loading a set's questions or a question's choices reads the whole table.

-- CreateIndex
CREATE INDEX "Question_questionSetId_idx" ON "Question"("questionSetId");

-- CreateIndex
CREATE INDEX "Choice_questionId_idx" ON "Choice"("questionId");
