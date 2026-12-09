// Vercel's "Ignored Build Step" for both projects that build from this repo.
// Exit 0 skips the build; exit 1 lets it run. Anything unexpected - no git
// history, an unreadable diff - builds, so a mistake here costs a build, never
// a deploy that should have happened.
//
//   node scripts/vercel-ignore.mjs portal   (qa-portal)
//   node scripts/vercel-ignore.mjs payment  (yh-ideal-payment)
//
// Every push used to build the whole app twice, previews included, and build
// minutes were most of the Vercel bill. Now:
//   - neither project builds previews; pull requests are checked by the free
//     GitHub workflow in .github/workflows/check.yml instead;
//   - qa-portal builds every production push;
//   - yh-ideal-payment builds a production push only if it changed something
//     the payment site is made of: a file its pages import, directly or not,
//     or the build, database and package setup they all share.
import { execFileSync } from "child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import path from "path";

const SKIP = 0;
const BUILD = 1;
const mode = process.argv[2];

function done(code, why) {
  console.log(`${code === SKIP ? "Skipping" : "Building"}: ${why}`);
  process.exit(code);
}

if (mode !== "portal" && mode !== "payment") done(BUILD, `unknown mode "${mode}"`);
if (process.env.VERCEL_ENV !== "production") {
  done(SKIP, "preview build - pull requests are checked on GitHub instead");
}
if (mode === "portal") done(BUILD, "production build of the portal");

// ---------------------------------------------------------------------------
// The payment site: what changed since its last successful deploy?
// ---------------------------------------------------------------------------

const previous = process.env.VERCEL_GIT_PREVIOUS_SHA;
const current = process.env.VERCEL_GIT_COMMIT_SHA || "HEAD";
if (!previous) done(BUILD, "no previous deployment to compare with");

function changedFiles() {
  const diff = () =>
    execFileSync("git", ["diff", "--name-only", previous, current], { encoding: "utf8" });
  try {
    return diff();
  } catch {
    // Vercel clones shallowly; fetch the old commit and try once more.
    try {
      execFileSync("git", ["fetch", "--quiet", "--depth=1", "origin", previous], { stdio: "ignore" });
      return diff();
    } catch {
      return null;
    }
  }
}

const out = changedFiles();
if (out === null) done(BUILD, `could not compare with ${previous.slice(0, 7)}`);
const changed = out.split("\n").map((f) => f.trim()).filter(Boolean);
if (changed.length === 0) done(BUILD, "no file changes found - a redeploy");

// Shared by every page of both sites: setup, database, packages, and the
// whole public folder (logos, icons).
const ALWAYS = [
  /^package(-lock)?\.json$/,
  /^next\.config\./,
  /^tsconfig\.json$/,
  /^postcss\.config\./,
  /^vercel\.json$/,
  /^prisma\//,
  /^public\//,
  /^scripts\/(migrate-|vercel-ignore)/,
  /^src\/(proxy|auth|middleware)\.ts$/,
  /^src\/generated\//,
  /^src\/types\//,
];

// Where the payment site's pages start. The root layout and app-level files
// wrap every page; login and password pages are reached from it.
const ENTRY_DIRS = [
  "src/app/payment",
  "src/app/login",
  "src/app/forgot-password",
  "src/app/reset-password",
  "src/app/api/auth",
  "src/app/api/cron",
];

const SOURCE = /\.(tsx?|jsx?|mjs|css)$/;

function listFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = path.posix.join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : SOURCE.test(name) ? [full] : [];
  });
}

function resolveImport(from, spec) {
  let base;
  if (spec.startsWith("@/")) base = path.posix.join("src", spec.slice(2));
  else if (spec.startsWith(".")) base = path.posix.join(path.posix.dirname(from), spec);
  else return null; // a package - covered by package.json
  const tries = [
    base,
    ...[".ts", ".tsx", ".js", ".mjs", ".css"].map((ext) => base + ext),
    ...["/index.ts", "/index.tsx", "/index.js"].map((idx) => base + idx),
  ];
  return tries.find((f) => existsSync(f) && statSync(f).isFile()) ?? null;
}

const IMPORT = /(?:import|export)\s[^"'`]*?from\s*["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|import\s+["']([^"']+)["']/g;

// Every file the payment site is built from, following imports from its pages.
const needed = new Set();
const queue = [
  ...ENTRY_DIRS.flatMap(listFiles),
  ...readdirSync("src/app")
    .map((name) => `src/app/${name}`)
    .filter((f) => statSync(f).isFile() && SOURCE.test(f)),
];
while (queue.length > 0) {
  const file = queue.pop();
  if (needed.has(file)) continue;
  needed.add(file);
  const text = readFileSync(file, "utf8");
  for (const m of text.matchAll(IMPORT)) {
    const target = resolveImport(file, m[1] ?? m[2] ?? m[3]);
    if (target && !needed.has(target)) queue.push(target);
  }
}

const relevant = changed.filter((f) => ALWAYS.some((re) => re.test(f)) || needed.has(f));
if (relevant.length > 0) {
  done(BUILD, `the payment site uses ${relevant.slice(0, 5).join(", ")}${relevant.length > 5 ? ", ..." : ""}`);
}
done(SKIP, `none of the ${changed.length} changed files are part of the payment site`);
