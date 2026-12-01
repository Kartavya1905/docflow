"use client";

import { useState } from "react";
import { titleSchema } from "@/lib/schemas";

type Props = { documentId: string; initialTitle: string; canRename: boolean };

// Owner: inline-editable title, saved on blur/Enter. Others: read-only heading.
export function TitleField({ documentId, initialTitle, canRename }: Props) {
  const [title, setTitle] = useState(initialTitle);
  const [saved, setSaved] = useState(initialTitle);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function commit() {
    const parsed = titleSchema.safeParse(title);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid title.");
      setTitle(saved);
      return;
    }
    if (parsed.data === saved) return setTitle(saved);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${documentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: parsed.data }),
      });
      const body = (await res.json().catch(() => ({}))) as { title?: string; error?: string };
      if (!res.ok || !body.title) throw new Error(body.error ?? "Couldn’t rename the document.");
      setSaved(body.title);
      setTitle(body.title);
      document.title = `${body.title} · DocFlow`;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t rename the document.");
      setTitle(saved);
    } finally {
      setBusy(false);
    }
  }

  if (!canRename) {
    return (
      <h1 className="truncate text-lg font-medium text-slate-900" title="Only the owner can rename this document">
        {saved}
      </h1>
    );
  }

  return (
    <div className="min-w-0 flex-1">
      <label htmlFor="doc-title" className="sr-only">Document title</label>
      <input
        id="doc-title" value={title} maxLength={200} disabled={busy}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") { setTitle(saved); e.currentTarget.blur(); }
        }}
        aria-invalid={error ? true : undefined} aria-describedby={error ? "doc-title-error" : undefined}
        className="w-full min-w-0 truncate rounded-md border border-transparent px-1.5 py-0.5 text-lg font-medium text-slate-900 hover:border-slate-300 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
      />
      {error && <p id="doc-title-error" role="alert" className="px-1.5 text-xs text-red-700">{error}</p>}
    </div>
  );
}
