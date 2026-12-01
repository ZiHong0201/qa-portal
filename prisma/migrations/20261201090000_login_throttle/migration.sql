-- Login throttling: a per-account count of recent attempts and a lock that
-- refuses every password for a while once too many have failed.
ALTER TABLE "User" ADD COLUMN "loginAttempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "loginAttemptAt" DATETIME;
ALTER TABLE "User" ADD COLUMN "loginLockedUntil" DATETIME;
