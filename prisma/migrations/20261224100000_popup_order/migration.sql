-- The order the pop-up images show in, lowest first. All start equal, which
-- keeps the order they had: newest first.
ALTER TABLE "PopupAd" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;
