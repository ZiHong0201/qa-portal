"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { FormState } from "@/lib/actions/auth";
import { setImageInput } from "@/lib/image-upload";
import type { CentreOption } from "@/lib/centres";
import { CentreCheckboxes } from "../centre-checkboxes";

type InitialItem = {
  name: string;
  description: string | null;
  cost: number;
  imageUrl: string | null;
  stock: number | null;
  limitPerStudent: number | null;
  centreIds: string[];
};

export function CatalogueForm({
  action,
  initial,
  centres,
  mustPick,
  submitLabel,
}: {
  action: (prevState: FormState, formData: FormData) => Promise<FormState>;
  initial?: InitialItem;
  centres: CentreOption[];
  /** A centre's admin: their own centres only, at least one ticked. */
  mustPick?: boolean;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  // Held as text so "blank" (no stock kept / no limit) survives a failed save.
  const [stock, setStock] = useState(initial?.stock == null ? "" : String(initial.stock));
  const [limit, setLimit] = useState(
    initial?.limitPerStudent == null ? "" : String(initial.limitPerStudent)
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="name">
          Name
        </label>
        <input
          id="name"
          name="name"
          required
          defaultValue={initial?.name}
          placeholder="e.g. Stationery Set"
          className="w-full rounded-md border border-gray-300 px-3 py-2"
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="description">
          Description (optional)
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={initial?.description ?? ""}
          className="w-full rounded-md border border-gray-300 px-3 py-2"
        />
      </div>

      <ImageField initialUrl={initial?.imageUrl ?? null} />

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="cost">
          Cost (points)
        </label>
        <input
          id="cost"
          name="cost"
          type="number"
          min={1}
          max={1000000}
          required
          defaultValue={initial?.cost ?? 100}
          className="w-32 rounded-md border border-gray-300 px-3 py-2"
        />
      </div>

      <div className="flex flex-wrap gap-6">
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="stock">
            Stock
          </label>
          <input
            id="stock"
            name="stock"
            type="number"
            min={0}
            max={100000}
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            placeholder="Not counted"
            className="w-32 rounded-md border border-gray-300 px-3 py-2"
          />
          <p className="mt-1 max-w-[16rem] text-xs text-gray-500">
            How many are left. Blank means stock is not counted. Students cannot exchange it at 0.
          </p>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="limitPerStudent">
            Limit per student
          </label>
          <input
            id="limitPerStudent"
            name="limitPerStudent"
            type="number"
            min={1}
            max={1000}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            placeholder="No limit"
            className="w-32 rounded-md border border-gray-300 px-3 py-2"
          />
          <p className="mt-1 max-w-[16rem] text-xs text-gray-500">
            Most times one student may exchange this gift. Blank means no limit.
          </p>
        </div>
      </div>

      <CentreCheckboxes centres={centres} selected={initial?.centreIds} what="gift" mustPick={mustPick} />
      {centres.length > 1 && (
        <p className="-mt-2 text-xs text-gray-500">
          Stock is one count across the ticked centres. To keep a separate count at each centre,
          make one gift per centre.
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700 disabled:opacity-50"
      >
        {pending ? "Saving..." : submitLabel}
      </button>
    </form>
  );
}

function ImageField({ initialUrl }: { initialUrl: string | null }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(initialUrl);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  async function applyFile(picked: File | undefined | null) {
    if (!picked || !inputRef.current) return;
    setImageError(null);
    const result = await setImageInput(inputRef.current, picked);
    if ("error" in result) {
      setImageError(result.error);
      setFileName(null);
      setPreviewUrl(initialUrl);
      return;
    }
    setFileName(result.file.name);
    setPreviewUrl(URL.createObjectURL(result.file));
  }

  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) =>
        i.type.startsWith("image/")
      );
      if (!item) return;
      e.preventDefault();
      applyFile(item.getAsFile());
    }
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  });

  return (
    <div>
      <label className="mb-1 block text-sm font-medium" htmlFor="image">
        Image (optional)
      </label>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          applyFile(e.dataTransfer.files?.[0]);
        }}
        className={`flex cursor-pointer flex-col items-center gap-3 rounded-md border-2 border-dashed px-4 py-6 text-center transition-colors ${
          isDragOver ? "border-blue-400 bg-blue-50" : "border-gray-300 hover:bg-gray-50"
        }`}
      >
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt="Item preview"
            className="h-32 w-32 rounded-md border border-gray-200 object-cover"
          />
        ) : (
          <p className="text-sm text-gray-500">Drag and drop an image here, paste from clipboard, or click to browse</p>
        )}
        <p className="text-xs text-gray-500">
          {fileName ?? (previewUrl ? "Drop, paste, or click to replace" : "PNG, JPEG, or WebP")}
        </p>
        <input
          ref={inputRef}
          id="image"
          name="image"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => applyFile(e.target.files?.[0])}
        />
      </div>
      {imageError && (
        <p role="alert" className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {imageError}
        </p>
      )}
    </div>
  );
}
