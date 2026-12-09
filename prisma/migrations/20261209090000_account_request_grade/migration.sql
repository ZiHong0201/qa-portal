-- The grade a student says they are in, as a starting point for whoever approves the request.
ALTER TABLE "AccountRequest" ADD COLUMN "grade" TEXT;
