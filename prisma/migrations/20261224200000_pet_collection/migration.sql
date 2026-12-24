-- Collecting pets: a pet evolves, joins the student's collection, and another egg starts.

-- CreateTable
CREATE TABLE "CollectedPet" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "species" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rare" BOOLEAN NOT NULL DEFAULT false,
    "hatchedAt" DATETIME,
    "evolvedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CollectedPet_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "CollectedPet_ownerId_idx" ON "CollectedPet"("ownerId");

-- The animal inside the egg (null: the element's first), when it evolved, and
-- which collected pet is shown around the portal (null: the one growing).
ALTER TABLE "StudyPet" ADD COLUMN "species" TEXT;
ALTER TABLE "StudyPet" ADD COLUMN "evolvedAt" DATETIME;
ALTER TABLE "StudyPet" ADD COLUMN "shownId" TEXT;
