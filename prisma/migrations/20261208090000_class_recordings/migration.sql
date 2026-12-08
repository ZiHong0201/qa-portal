-- Class recordings, synced from recordings.csv in Google Drive, and students'
-- exchanges of points for them.

-- CreateTable
CREATE TABLE "ClassRecording" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shareLink" TEXT NOT NULL,
    "centreId" TEXT NOT NULL,
    "grade" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "className" TEXT NOT NULL,
    "lesson" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    "deletesOn" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ClassRecording_centreId_fkey" FOREIGN KEY ("centreId") REFERENCES "Centre" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RecordingPurchase" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "recordingId" TEXT NOT NULL,
    "cost" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RecordingPurchase_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RecordingPurchase_recordingId_fkey" FOREIGN KEY ("recordingId") REFERENCES "ClassRecording" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- A portal reset clears recording exchanges with the rest of the spending.
-- Added in place rather than by rebuilding the table, as Prisma would.
ALTER TABLE "PortalReset" ADD COLUMN "recordingPurchasesCleared" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE UNIQUE INDEX "ClassRecording_shareLink_key" ON "ClassRecording"("shareLink");

-- CreateIndex
CREATE INDEX "ClassRecording_centreId_grade_subject_idx" ON "ClassRecording"("centreId", "grade", "subject");

-- CreateIndex
CREATE INDEX "RecordingPurchase_studentId_idx" ON "RecordingPurchase"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "RecordingPurchase_studentId_recordingId_key" ON "RecordingPurchase"("studentId", "recordingId");
