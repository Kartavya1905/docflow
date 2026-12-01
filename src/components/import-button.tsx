"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Loader2 } from "lucide-react";

const MAX_BYTES = 1024 * 1024;

// Imports a UTF-8 .txt file as a new document. The server re-validates everything.
export function ImportButton() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    if (!/\.txt$/i.test(file.name)) return setError("Only .txt files can be imported.");
    if (file.size > MAX_BYTES) return setError("The file is larger than 1 MB.");

    setPending(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/import", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !body.id) throw new Error(body.error ?? "Import failed.");
      router.push(`/doc/${body.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed.");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <input
        ref={input} type="file" accept=".txt,text/plain" className="sr-only" tabIndex={-1} aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // allow re-selecting the same file
          if (file) void upload(file);
        }}
      />
      <button
        type="button" onClick={() => input.current?.click()} disabled={pending}
        className="flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FileUp className="size-4" aria-hidden />}
        {pending ? "Importing…" : "Import .txt"}
      </button>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      <p className="text-xs text-slate-500">UTF-8 text, up to 1 MB</p>
    </div>
  );
}
