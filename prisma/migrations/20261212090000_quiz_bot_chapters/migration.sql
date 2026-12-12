-- The chapter a quiz-bot question was written for; null for the mixed quiz.
ALTER TABLE "BotQuestion" ADD COLUMN "chapter" TEXT;

-- A drawing that goes with the question, as SVG markup.
ALTER TABLE "BotQuestion" ADD COLUMN "diagramSvg" TEXT;
