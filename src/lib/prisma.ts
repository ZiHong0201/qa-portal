import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// HTTPS rather than the WebSocket a libsql:// address selects. Over a
// WebSocket each server copy keeps one long-lived connection, and when it
// stalls the query on it never returns. The adapter runs queries one at a
// time, so every later request on that copy queued behind it and the whole
// portal timed out, login included, until a redeploy replaced the copies.
// Over HTTPS each query is its own request: nothing is held open to stall,
// and a single query measured about three times faster (see live-db.ts).
// A file: address, for local testing, is left as it is.
const url = process.env.TURSO_DATABASE_URL!.replace(/^libsql:\/\//, "https://");

const adapter = new PrismaLibSql({
  url,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
