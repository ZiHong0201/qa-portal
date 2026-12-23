-- The teacher's reply to a student's feedback, and where it has got to.
ALTER TABLE "Feedback" ADD COLUMN "status" TEXT;
ALTER TABLE "Feedback" ADD COLUMN "reply" TEXT;
ALTER TABLE "Feedback" ADD COLUMN "repliedAt" DATETIME;
ALTER TABLE "Feedback" ADD COLUMN "replyUnseen" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Feedback_studentId_replyUnseen_idx" ON "Feedback"("studentId", "replyUnseen");

-- The two questions that named Mr Tan now say {teacher}, which each student
-- reads as their own centre's teacher (lib/feedback: withTeacher). Only while
-- they still carry the wording they were created with: a question the admin
-- has reworded is left as they wrote it.
UPDATE "FeedbackQuestion" SET "labelEn" = 'Rate {teacher}'
  WHERE "role" = 'RATING' AND "labelEn" = 'Rate Mr Tan';
UPDATE "FeedbackQuestion" SET "labelEn" = 'Will you recommend {teacher} to your friends?'
  WHERE "role" = 'RECOMMEND' AND "labelEn" = 'Will you recommend Mr Tan to your friends?';
UPDATE "FeedbackQuestion" SET "labelZh" = '你会把{teacher}推荐给朋友吗？'
  WHERE "role" = 'RECOMMEND' AND "labelZh" = '你会把 Mr Tan 推荐给朋友吗？';
