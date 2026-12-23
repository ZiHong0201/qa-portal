-- The Pet House: food, clothes and furniture students buy with points.

-- CreateTable
CREATE TABLE "PetPurchase" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "item" TEXT NOT NULL,
    "cost" INTEGER NOT NULL,
    "day" TEXT NOT NULL,
    "keptItem" TEXT,
    "inUse" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PetPurchase_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "PetPurchase_studentId_keptItem_key" ON "PetPurchase"("studentId", "keptItem");

-- The last day the pet was given a snack: it is happy for the rest of that day.
ALTER TABLE "StudyPet" ADD COLUMN "treatDay" TEXT;
