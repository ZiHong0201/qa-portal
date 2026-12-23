// An exam paper on its way to being imported into a question set: limits and
// checks shared by the browser, the upload route and the import itself. No
// Prisma here. The file goes from the browser straight to the papers' private
// Blob store, is read once by the import, and is then deleted.

export const MAX_IMPORT_BYTES = 30 * 1024 * 1024;
export const IMPORT_BLOB_FOLDER = "imports";

export const IMPORT_TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;
export type ImportKind = keyof typeof IMPORT_TYPES;

/** By the name's ending: a computer without Word gives a .docx no type. */
export function importKind(fileName: string): ImportKind | null {
  const ending = /\.(pdf|docx)$/i.exec(fileName)?.[1].toLowerCase();
  return (ending as ImportKind | undefined) ?? null;
}

/** Each set has its own folder, so access can be checked from the address. */
export function importFolder(setId: string): string {
  return `${IMPORT_BLOB_FOLDER}/${setId}/`;
}

/** Whether an address sent by the browser is a file uploaded for this set. */
export function isImportBlobUrl(url: string, setId: string): boolean {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      u.hostname.endsWith(".blob.vercel-storage.com") &&
      u.pathname.startsWith(`/${importFolder(setId)}`)
    );
  } catch {
    return false;
  }
}
