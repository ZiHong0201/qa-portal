-- The last day a student can watch a recording they exchanged for. Added with
-- ALTER TABLE, so no row is copied or dropped.

-- AlterTable
ALTER TABLE "RecordingPurchase" ADD COLUMN "watchUntil" TEXT;
