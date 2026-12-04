import type { HTMLAttributes, ReactNode } from "react";
import { parseChoiceRow, parseTextBlocks } from "@/lib/table-text";

/**
 * A question body (or explanation) with its tables drawn as tables. The
 * text between them keeps its line breaks. See src/lib/table-text.ts for how
 * a table is written.
 */
export function QuestionText({
  text,
  className = "",
  tableClassName = "",
  children,
  ...rest
}: {
  text: string;
  className?: string;
  /** Extra classes for each table, e.g. a text size for the live screen. */
  tableClassName?: string;
  /** Rendered after the text, inside the same element. */
  children?: ReactNode;
} & HTMLAttributes<HTMLDivElement>) {
  const blocks = parseTextBlocks(text);
  return (
    <div className={className} {...rest}>
      {blocks.map((b, i) =>
        b.kind === "text" ? (
          <p key={i} className="whitespace-pre-wrap">
            {b.text}
          </p>
        ) : (
          <div key={i} className="my-2 overflow-x-auto">
            <table className={`border-collapse text-left font-normal ${tableClassName}`}>
              <thead>
                <tr>
                  {b.rows[0].map((cell, j) => (
                    <th
                      key={j}
                      scope="col"
                      className="border border-gray-300 bg-gray-100 px-3 py-1.5 font-semibold"
                    >
                      {cell}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.rows.slice(1).map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, j) => (
                      <td key={j} className="border border-gray-300 px-3 py-1.5">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
      {children}
    </div>
  );
}

/**
 * One option on its own, e.g. the correct answer quoted back: a small
 * one-row table when it is a table row with named columns, else the text.
 */
export function ChoiceText({ text, className = "" }: { text: string; className?: string }) {
  const row = parseChoiceRow(text);
  if (!row) return <span className={className}>{text}</span>;
  return (
    <span className={`my-1 block overflow-x-auto ${className}`}>
      <table className="border-collapse text-left text-sm">
        <thead>
          <tr>
            {row.headers.map((h, j) => (
              <th key={j} scope="col" className="border border-current/25 px-2 py-1 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {row.cells.map((c, j) => (
              <td key={j} className="border border-current/25 px-2 py-1">
                {c}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </span>
  );
}
