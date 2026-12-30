import { PaperForm, type PaperPart } from "./marking";

type Stem = { body: string; diagramUrl: string | null } | null;

/** The question's intro and diagram, folded away. */
export function StemDetails({ stem }: { stem: Stem }) {
  if (!stem || !(stem.diagramUrl || stem.body)) return null;
  return (
    // The diagram the part refers to: a structured question's answer often
    // only makes sense next to it ("label X on the diagram").
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-sky-700">Show the question&apos;s intro and diagram</summary>
      <div className="mt-2 flex flex-col gap-2 rounded-md border border-sky-100 bg-sky-50/50 p-3">
        {stem.body && <p className="whitespace-pre-wrap text-gray-700">{stem.body}</p>}
        {stem.diagramUrl && (
          <a href={stem.diagramUrl} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={stem.diagramUrl}
              alt="Diagram"
              className="max-h-64 w-auto max-w-full rounded-md border border-sky-200 bg-white"
            />
          </a>
        )}
      </div>
    </details>
  );
}

/**
 * One question a student answered on paper: the photo once, and every part it
 * holds beside it. On a phone the photo stays along the top, scrolling on its
 * own, while the parts go by under it.
 */
export function PaperCard({
  student,
  stem,
  photos,
  parts,
}: {
  student: string;
  stem: Stem;
  photos: string[];
  parts: PaperPart[];
}) {
  const intro = stem?.body.trim().split("\n")[0] ?? "";
  return (
    <li className="rounded-lg border border-gray-200 bg-white p-4">
      <p className="text-sm text-gray-500">
        <span className="font-semibold text-gray-900">{student}</span>
        {intro && <> · {intro.length > 120 ? `${intro.slice(0, 120).trimEnd()}…` : intro}</>} · {parts.length} parts
      </p>
      <StemDetails stem={stem} />
      <div className="paper-card mt-3">
        <div className="paper-photo border-gray-300 bg-white">
          <p className="mb-1.5 text-xs font-medium text-gray-500">
            {photos.length === 1 ? "1 photo" : `${photos.length} photos`} · tap to open full size
          </p>
          <div className="flex flex-col gap-2">
            {photos.map((url, i) => (
              <a key={url} href={url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`Photo ${i + 1} of the student's working`}
                  className="w-full max-w-4xl rounded-md border border-gray-200"
                />
              </a>
            ))}
          </div>
        </div>
        <PaperForm parts={parts} />
      </div>
    </li>
  );
}
