"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { addPaperFromBulk, finishBulkUpload } from "@/lib/actions/papers";
import { formatBytes, guessFormAndSubject, parsePaperFileName } from "@/lib/papers";
import { checkPdf, uploadPaperPdf } from "@/lib/papers-upload";

type Status =
  | { kind: "ready" }
  | { kind: "uploading"; what: "paper" | "answers"; pct: number }
  | { kind: "saving" }
  | { kind: "done" }
  | { kind: "failed"; message: string };

type Row = {
  key: string;
  folder: string;
  include: boolean;
  title: string;
  year: string;
  source: string;
  paper: string;
  paperFile: File | null;
  answersFile: File | null;
  status: Status;
};

const THIS_YEAR = new Date().getFullYear();

/** Where a picked file sits, e.g. "AfterProcess/2008 Johor/x.pdf". */
const pathOf = (f: File) => f.webkitRelativePath || f.name;

/**
 * Turns the files of a picked folder into one row per paper: PDFs only,
 * nothing under a "_build" folder, and each "... - Answers.pdf" paired with
 * the paper of the same name in the same folder.
 */
function rowsFromFiles(files: File[]): Row[] {
  const groups = new Map<string, Row>();
  for (const file of files) {
    const path = pathOf(file);
    if (!/\.pdf$/i.test(file.name)) continue;
    const parts = path.split("/");
    if (parts.some((p) => p === "_build")) continue;
    const folder = parts.slice(0, -1).join("/");
    const parsed = parsePaperFileName(file.name);
    const key = `${folder}|${parsed.title.toLowerCase()}`;
    const row =
      groups.get(key) ??
      ({
        key,
        folder: parts.length > 1 ? parts[parts.length - 2] : "",
        include: true,
        title: parsed.title,
        year: parsed.year ? String(parsed.year) : "",
        source: parsed.source ?? "",
        paper: parsed.paper ?? "",
        paperFile: null,
        answersFile: null,
        status: { kind: "ready" },
      } satisfies Row);
    if (parsed.isAnswers) row.answersFile = file;
    else row.paperFile = file;
    groups.set(key, row);
  }
  return [...groups.values()]
    .map((r) => ({ ...r, include: r.paperFile !== null }))
    .sort((a, b) => Number(a.year || 0) - Number(b.year || 0) || a.title.localeCompare(b.title));
}

/** Why a row cannot be uploaded as it stands, or null. */
function rowProblem(row: Row): string | null {
  if (!row.paperFile) return "No paper PDF - only an answer scheme was found.";
  if (!row.title.trim()) return "Give it a title.";
  const year = Number(row.year);
  if (!Number.isInteger(year) || year < 1990 || year > THIS_YEAR + 1) return "Enter the year.";
  if (!row.source.trim()) return "Say where it is from.";
  return checkPdf(row.paperFile, "paper") ?? (row.answersFile ? checkPdf(row.answersFile, "answer scheme") : null);
}

export function BulkUpload({
  grades,
  subjects,
  existing,
}: {
  grades: string[];
  subjects: string[];
  /** "subject|year|title" of every paper already in the library. */
  existing: string[];
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [chosenGrades, setChosenGrades] = useState<string[]>([]);
  const [subject, setSubject] = useState(subjects[0] ?? "");
  const [release, setRelease] = useState(false);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const existingSet = useMemo(() => new Set(existing), [existing]);
  const isDuplicate = (r: Row) => existingSet.has(`${subject}|${Number(r.year)}|${r.title.trim()}`);

  // Leaving mid-upload would strand the rest of the batch.
  useEffect(() => {
    if (!running) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  function pick(files: FileList | null) {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    const next = rowsFromFiles(list);
    setRows(next);
    setFinished(false);
    setError(next.length === 0 ? "No PDFs found in that folder." : null);
    // "F5Phy Past Year - ..." suggests Form 5 Physics; staff can change it.
    const first = list.find((f) => /\.pdf$/i.test(f.name));
    if (first) {
      const guess = guessFormAndSubject(first.name, grades, subjects);
      if (guess.grade) setChosenGrades([guess.grade]);
      if (guess.subject) setSubject(guess.subject);
    }
  }

  function update(key: string, change: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...change } : r)));
  }

  const toUpload = rows.filter((r) => r.include && !isDuplicate(r) && r.status.kind !== "done");
  const doneCount = rows.filter((r) => r.status.kind === "done").length;
  const failedCount = rows.filter((r) => r.status.kind === "failed").length;

  async function start() {
    setError(null);
    if (chosenGrades.length === 0) return setError("Tick at least one form.");
    if (!subject) return setError("Choose a subject.");
    const bad = toUpload.find((r) => rowProblem(r));
    if (bad) return setError(`${bad.title || bad.folder}: ${rowProblem(bad)}`);
    if (toUpload.length === 0) return setError("Nothing to upload - tick at least one paper.");

    setRunning(true);
    for (const row of toUpload) {
      const set = (status: Status) => update(row.key, { status });
      try {
        set({ kind: "uploading", what: "paper", pct: 0 });
        const fileUrl = await uploadPaperPdf(row.paperFile!, (pct) =>
          set({ kind: "uploading", what: "paper", pct })
        );
        let answersUrl: string | null = null;
        if (row.answersFile) {
          set({ kind: "uploading", what: "answers", pct: 0 });
          answersUrl = await uploadPaperPdf(row.answersFile, (pct) =>
            set({ kind: "uploading", what: "answers", pct })
          );
        }
        set({ kind: "saving" });
        const result = await addPaperFromBulk({
          title: row.title.trim(),
          grades: chosenGrades,
          subject,
          year: Number(row.year),
          source: row.source.trim(),
          paper: row.paper.trim() || null,
          fileUrl,
          fileName: row.paperFile!.name,
          answersUrl,
          answersName: row.answersFile?.name ?? null,
          release,
        });
        set(result.error ? { kind: "failed", message: result.error } : { kind: "done" });
      } catch (e) {
        set({ kind: "failed", message: e instanceof Error ? e.message : "Upload failed." });
      }
    }
    await finishBulkUpload().catch(() => {});
    setRunning(false);
    setFinished(true);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <label className="mb-1 block text-sm font-medium" htmlFor="folder">
          Folder of past papers
        </label>
        <input
          id="folder"
          type="file"
          multiple
          disabled={running}
          // Picks a whole folder, sub-folders and all. Not in React's types.
          {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
          onChange={(e) => pick(e.target.files)}
          className="block w-full text-sm"
        />
        <p className="mt-1 text-xs text-gray-500">
          e.g. <code>Tuition\PHYSICS F5\Past Year\AfterProcess</code>. Your browser may ask you to confirm
          uploading the folder.
        </p>
      </div>

      {rows.length > 0 && (
        <>
          <div className="flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-4 sm:flex-row sm:items-start">
            <div>
              <span className="mb-1 block text-sm font-medium">Forms (every paper)</span>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {grades.map((g) => (
                  <label key={g} className="flex items-center gap-1.5 text-sm">
                    <input
                      type="checkbox"
                      disabled={running}
                      checked={chosenGrades.includes(g)}
                      onChange={(e) =>
                        setChosenGrades((cur) => (e.target.checked ? [...cur, g] : cur.filter((x) => x !== g)))
                      }
                    />
                    {g}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="bulk-subject">
                Subject (every paper)
              </label>
              <select
                id="bulk-subject"
                disabled={running}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="rounded-md border border-gray-300 px-3 py-1.5"
              >
                {subjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm sm:mt-6">
              <input
                type="checkbox"
                disabled={running}
                checked={release}
                onChange={(e) => setRelease(e.target.checked)}
              />
              Release the papers to students now (answer schemes stay hidden)
            </label>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs text-gray-500">
                <tr>
                  <th className="p-2">
                    <input
                      type="checkbox"
                      aria-label="Upload all"
                      disabled={running}
                      checked={rows.every((r) => r.include || !r.paperFile)}
                      onChange={(e) =>
                        setRows((rs) => rs.map((r) => ({ ...r, include: e.target.checked && !!r.paperFile })))
                      }
                    />
                  </th>
                  <th className="p-2">Title</th>
                  <th className="p-2">Year</th>
                  <th className="p-2">Source</th>
                  <th className="p-2">Paper</th>
                  <th className="p-2">Files</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const duplicate = isDuplicate(r);
                  const locked = running || r.status.kind === "done";
                  const problem = r.include && !duplicate ? rowProblem(r) : null;
                  return (
                    <tr key={r.key} className="border-t border-gray-100 align-top">
                      <td className="p-2">
                        <input
                          type="checkbox"
                          aria-label={`Upload ${r.title}`}
                          disabled={locked || !r.paperFile || duplicate}
                          checked={r.include && !duplicate}
                          onChange={(e) => update(r.key, { include: e.target.checked })}
                        />
                      </td>
                      <td className="p-2">
                        <input
                          value={r.title}
                          disabled={locked}
                          onChange={(e) => update(r.key, { title: e.target.value })}
                          className="w-64 rounded border border-gray-200 px-2 py-1"
                        />
                        <p className="mt-0.5 text-xs text-gray-400">{r.folder}</p>
                      </td>
                      <td className="p-2">
                        <input
                          value={r.year}
                          inputMode="numeric"
                          disabled={locked}
                          onChange={(e) => update(r.key, { year: e.target.value })}
                          className="w-16 rounded border border-gray-200 px-2 py-1"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          value={r.source}
                          disabled={locked}
                          onChange={(e) => update(r.key, { source: e.target.value })}
                          className="w-48 rounded border border-gray-200 px-2 py-1"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          value={r.paper}
                          disabled={locked}
                          onChange={(e) => update(r.key, { paper: e.target.value })}
                          className="w-20 rounded border border-gray-200 px-2 py-1"
                        />
                      </td>
                      <td className="p-2 text-xs whitespace-nowrap text-gray-600">
                        {r.paperFile ? `Paper ${formatBytes(r.paperFile.size)}` : "No paper"}
                        <br />
                        {r.answersFile ? `Answers ${formatBytes(r.answersFile.size)}` : "No answers"}
                      </td>
                      <td className="p-2 text-xs">
                        <StatusCell
                          status={r.status}
                          duplicate={duplicate}
                          problem={problem}
                          include={r.include}
                          noPaper={!r.paperFile}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          <div className="flex flex-wrap items-center gap-4">
            {!finished && (
              <button
                type="button"
                onClick={start}
                disabled={running}
                className="rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {running
                  ? `Uploading ${doneCount + failedCount + 1} of ${doneCount + failedCount + toUpload.length}…`
                  : `Upload ${toUpload.length} paper${toUpload.length === 1 ? "" : "s"}`}
              </button>
            )}
            {finished && (
              <>
                <p className="text-sm text-gray-700">
                  {doneCount} uploaded{failedCount > 0 && `, ${failedCount} failed`}.
                </p>
                {failedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setRows((rs) =>
                        rs.map((r) => (r.status.kind === "failed" ? { ...r, status: { kind: "ready" } } : r))
                      );
                      setFinished(false);
                    }}
                    className="rounded-md border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50"
                  >
                    Try the failed ones again
                  </button>
                )}
                <Link href="/admin/papers" className="text-sm text-sky-700 hover:underline">
                  Go to the library
                </Link>
              </>
            )}
            {running && <span className="text-xs text-gray-500">Keep this page open until it finishes.</span>}
          </div>
        </>
      )}
    </div>
  );
}

function StatusCell({
  status,
  duplicate,
  problem,
  include,
  noPaper,
}: {
  status: Status;
  duplicate: boolean;
  problem: string | null;
  include: boolean;
  noPaper: boolean;
}) {
  if (status.kind === "done") return <span className="font-medium text-green-700">Uploaded</span>;
  if (status.kind === "failed") return <span className="text-red-700">{status.message}</span>;
  if (status.kind === "saving") return <span className="text-sky-700">Saving…</span>;
  if (status.kind === "uploading") {
    return (
      <span className="text-sky-700">
        {status.what === "paper" ? "Paper" : "Answers"} {status.pct}%
      </span>
    );
  }
  if (noPaper) return <span className="text-amber-700">No paper PDF, only answers</span>;
  if (duplicate) return <span className="text-gray-500">Already in the library</span>;
  if (!include) return <span className="text-gray-400">Skipped</span>;
  if (problem) return <span className="text-amber-700">{problem}</span>;
  return <span className="text-gray-500">Ready</span>;
}
