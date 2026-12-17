-- Which exam paper a question set belongs to: P1 (Paper 1, MCQ), or P2A /
-- P2B / P2C (Paper 2, Bahagian A/B/C). Null for sets outside a paper, which
-- is every set made before this.

-- AlterTable
ALTER TABLE "QuestionSet" ADD COLUMN "paper" TEXT;
