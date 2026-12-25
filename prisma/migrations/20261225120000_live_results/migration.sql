-- Live quiz results on student accounts. A player who joins logged in is
-- tied to their account; a guest's studentId stays null, as does everyone's
-- in games played before this. Only adds: nothing existing is changed.
ALTER TABLE "LiveParticipant" ADD COLUMN "studentId" TEXT;

-- One player per account per game. Guests do not count: NULLs never clash.
CREATE UNIQUE INDEX "LiveParticipant_quizId_studentId_key" ON "LiveParticipant"("quizId", "studentId");

-- What a student keeps from a game, after the game itself is deleted.
CREATE TABLE "LiveResult" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "playedAs" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "rank" INTEGER NOT NULL,
    "players" INTEGER NOT NULL,
    "correct" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "playedAt" DATETIME NOT NULL,
    CONSTRAINT "LiveResult_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "LiveResult_quizId_studentId_key" ON "LiveResult"("quizId", "studentId");
CREATE INDEX "LiveResult_studentId_playedAt_idx" ON "LiveResult"("studentId", "playedAt");
