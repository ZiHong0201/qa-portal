-- Login page content: a text notice can show on the login page as well as
-- (or instead of) the ticker, and an image beside the login form as well as
-- (or instead of) the pop-up after login.
ALTER TABLE "Announcement" ADD COLUMN "placement" TEXT NOT NULL DEFAULT 'bar';
ALTER TABLE "PopupAd" ADD COLUMN "placement" TEXT NOT NULL DEFAULT 'popup';
