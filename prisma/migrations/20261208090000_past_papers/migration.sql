-- The past-year paper library: PDFs in private Vercel Blob storage, released
-- to students by staff. Only adds tables, so it is safe to apply while the
-- previous deployment is still serving.

-- CreateTable
CREATE TABLE "PastPaper" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "paper" TEXT,
    "notes" TEXT,
    "fileUrl" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "answersUrl" TEXT,
    "answersName" TEXT,
    "answersSize" INTEGER,
    "released" BOOLEAN NOT NULL DEFAULT false,
    "answersReleased" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "createdById" TEXT NOT NULL,
    CONSTRAINT "PastPaper_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PastPaperGrade" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pastPaperId" TEXT NOT NULL,
    "grade" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PastPaperGrade_pastPaperId_fkey" FOREIGN KEY ("pastPaperId") REFERENCES "PastPaper" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PastPaper_subject_year_idx" ON "PastPaper"("subject", "year");

-- CreateIndex
CREATE UNIQUE INDEX "PastPaperGrade_pastPaperId_grade_key" ON "PastPaperGrade"("pastPaperId", "grade");

