// Applies pending prisma/migrations/*/migration.sql files directly to the
// Turso database over its HTTP API, and records them in a `_prisma_migrations`
// table (matching Prisma's own format) so this script knows what's already
// applied on the next run.
//
// This exists because `prisma migrate dev`/`deploy` can't target a
// `libsql://` datasource directly - Prisma's migration engine needs either a
// local file or the Turso CLI, and the Turso CLI requires WSL on Windows.
// Whenever the schema changes, run `prisma migrate dev` locally (against the
// local dev.db) as usual to generate the new migration file, then run this
// script to apply it to Turso: `node scripts/migrate-turso.mjs`
//
// More than one Vercel project builds from this repository against the same
// database (qa-portal and yh-ideal-payment), and every production build runs
// this script. Two of them starting together used to apply the same new
// migration twice, and the slower build failed on "table already exists".
// So the whole run now holds a lock: the second build waits, then finds
// everything applied and skips it.
import "dotenv/config";
import { createClient } from "@libsql/client";
import { readFileSync, readdirSync } from "fs";
import { createHash, randomUUID } from "crypto";
import path from "path";

const client = createClient({
  url: process.env.TURSO_DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

const MIGRATIONS_DIR = path.join(process.cwd(), "prisma", "migrations");

async function ensureMigrationsTable() {
  await client.execute(`
    CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
      "id" TEXT PRIMARY KEY NOT NULL,
      "checksum" TEXT NOT NULL,
      "finished_at" DATETIME,
      "migration_name" TEXT NOT NULL,
      "logs" TEXT,
      "rolled_back_at" DATETIME,
      "started_at" DATETIME NOT NULL DEFAULT current_timestamp,
      "applied_steps_count" INTEGER UNSIGNED NOT NULL DEFAULT 0
    )
  `);
}

// ---------------------------------------------------------------------------
// The lock: one row in _migration_lock while a run is migrating. Taken with a
// single INSERT, which only one run can win; the others wait their turn.
// ---------------------------------------------------------------------------

// How long a run waits for another before giving up. A build that waits this
// long fails, which leaves the previous deployment live - the safe outcome.
const LOCK_WAIT_MS = 8 * 60 * 1000;
// A lock older than this belongs to a run that died without letting go: a
// cancelled build, say. Real migrations take seconds.
const LOCK_STALE_MS = 10 * 60 * 1000;
const RETRY_MS = 3000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A busy database (two local runs on one file) is worth retrying; anything
// else is a real failure.
const isBusy = (e) => /SQLITE_BUSY|database is locked/i.test(String(e?.code ?? e?.message ?? e));
const isTaken = (e) => /UNIQUE|PRIMARY KEY|constraint/i.test(String(e?.message ?? e));

/** Runs fn, retrying while the database reports itself busy. */
async function whenFree(fn, deadline) {
  for (;;) {
    try {
      return await fn();
    } catch (e) {
      if (!isBusy(e) || Date.now() > deadline) throw e;
      await sleep(250 + Math.random() * 500);
    }
  }
}

async function acquireLock() {
  const holder = randomUUID();
  const deadline = Date.now() + LOCK_WAIT_MS;
  await whenFree(
    () =>
      client.execute(`
        CREATE TABLE IF NOT EXISTS "_migration_lock" (
          "id" INTEGER PRIMARY KEY CHECK ("id" = 1),
          "holder" TEXT NOT NULL,
          "acquired_at" INTEGER NOT NULL
        )
      `),
    deadline
  );

  let waiting = false;
  for (;;) {
    try {
      await whenFree(
        () =>
          client.execute({
            sql: `INSERT INTO "_migration_lock" ("id", "holder", "acquired_at") VALUES (1, ?, ?)`,
            args: [holder, Date.now()],
          }),
        deadline
      );
      if (waiting) console.log("Lock free - continuing.");
      return holder;
    } catch (e) {
      if (!isTaken(e)) throw e;
    }

    const current = await whenFree(
      () => client.execute(`SELECT "holder", "acquired_at" FROM "_migration_lock" WHERE "id" = 1`),
      deadline
    );
    const row = current.rows[0];
    if (row && Date.now() - Number(row.acquired_at) > LOCK_STALE_MS) {
      console.log("Clearing a migration lock left behind by a run that never finished.");
      // Only that holder's lock, so two runs clearing it at once cannot
      // remove a lock one of them has just taken.
      await whenFree(
        () =>
          client.execute({
            sql: `DELETE FROM "_migration_lock" WHERE "id" = 1 AND "holder" = ?`,
            args: [row.holder],
          }),
        deadline
      );
      continue;
    }
    if (Date.now() > deadline) {
      throw new Error("Gave up waiting for another build to finish migrating the database.");
    }
    if (!waiting) {
      console.log("Another build is migrating the database - waiting for it to finish.");
      waiting = true;
    }
    await sleep(RETRY_MS);
  }
}

async function releaseLock(holder) {
  await whenFree(
    () =>
      client.execute({
        sql: `DELETE FROM "_migration_lock" WHERE "id" = 1 AND "holder" = ?`,
        args: [holder],
      }),
    Date.now() + 60_000
  );
}

async function alreadyApplied(name) {
  const res = await client.execute({
    sql: `SELECT 1 FROM "_prisma_migrations" WHERE migration_name = ? AND finished_at IS NOT NULL`,
    args: [name],
  });
  return res.rows.length > 0;
}

async function applyMigration(dirName) {
  if (await alreadyApplied(dirName)) {
    console.log(`skip (already applied): ${dirName}`);
    return;
  }

  const sqlPath = path.join(MIGRATIONS_DIR, dirName, "migration.sql");
  const sql = readFileSync(sqlPath, "utf8");
  const checksum = createHash("sha256").update(sql).digest("hex");

  console.log(`applying: ${dirName}`);
  await client.executeMultiple(sql);

  await client.execute({
    sql: `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, started_at, applied_steps_count) VALUES (?, ?, CURRENT_TIMESTAMP, ?, CURRENT_TIMESTAMP, 1)`,
    args: [randomUUID(), checksum, dirName],
  });
}

async function main() {
  if (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN) {
    throw new Error("Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in .env first.");
  }

  // A local database file (for testing) answers "busy" at once by default
  // when another run is writing; give it a moment to finish instead.
  if (process.env.TURSO_DATABASE_URL.startsWith("file:")) {
    await client.execute("PRAGMA busy_timeout = 5000");
  }

  const holder = await acquireLock();
  try {
    await ensureMigrationsTable();

    const dirs = readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    // Checked under the lock, so a migration another build applied while
    // this one waited is skipped rather than run again.
    for (const dir of dirs) {
      await applyMigration(dir);
    }
  } finally {
    await releaseLock(holder);
  }

  console.log("Done.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
