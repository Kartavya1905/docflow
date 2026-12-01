"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { ArrowLeft, Save, Users } from "lucide-react";
import type { DocumentDetail } from "@/lib/documents";
import type { TiptapDoc } from "@/lib/schemas";
import { Toolbar } from "./toolbar";
import { TitleField } from "./title-field";
import { SaveStatusBadge } from "./save-status";
import { ShareDialog } from "./share-dialog";
import { clearBackup, readBackup, useDocumentSave } from "./use-document-save";

type Notice = { kind: "restored" } | { kind: "stale"; content: TiptapDoc } | null;

export function DocumentEditor({ doc }: { doc: DocumentDetail }) {
  const save = useDocumentSave(doc.id, doc.version);
  const [notice, setNotice] = useState<Notice>(null);

  // 1. Tiptap with the open-source StarterKit (includes underline + undo/redo in v3).
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false })],
    content: doc.content,
    immediatelyRender: false,
    editorProps: { attributes: { class: "doc-content", "aria-label": "Document content" } },
    // 2. Recover work left unsaved in this browser (failed save, closed tab).
    onCreate: ({ editor: e }) => {
      const backup = readBackup(doc.id);
      if (!backup) return;
      if (JSON.stringify(backup.content) === JSON.stringify(e.getJSON())) return clearBackup(doc.id);
      if (backup.baseVersion === doc.version) {
        e.commands.setContent(backup.content, { emitUpdate: true });
        setNotice({ kind: "restored" });
      } else {
        setNotice({ kind: "stale", content: backup.content });
      }
    },
    onUpdate: ({ editor: e }) => save.onChange(e.getJSON() as TiptapDoc),
  });

  // 3. Ctrl/Cmd+S saves immediately.
  const { save: saveNow } = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveNow();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saveNow]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur md:px-6">
        <div className="flex items-center gap-2">
          <Link href="/dashboard" aria-label="Back to documents" className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600">
            <ArrowLeft className="size-4" aria-hidden />
          </Link>
          <TitleField documentId={doc.id} initialTitle={doc.title} canRename={doc.role === "owner"} />
          {doc.role !== "owner" && (
            <span className="hidden items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 sm:flex" title={doc.owner.email}>
              <Users className="size-3" aria-hidden /> Shared by {doc.owner.displayName}
            </span>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-3">
            <SaveStatusBadge status={save.status} />
            <button
              type="button" onClick={() => void save.save()} title="Save (Ctrl+S)"
              disabled={save.status === "saving" || save.status === "conflict"}
              className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-50"
            >
              <Save className="size-4" aria-hidden /> Save
            </button>
            {doc.role === "owner" && <ShareDialog documentId={doc.id} title={doc.title} owner={doc.owner} />}
          </div>
        </div>
        <div className="mt-2 flex justify-center">{editor ? <Toolbar editor={editor} /> : <div className="h-10" />}</div>
      </header>

      {/* 4. Save problems and recovery notices; content is never discarded silently. */}
      <div className="mx-auto w-full max-w-[816px] px-3 pt-3 empty:hidden">
        {save.status === "conflict" && (
          <Banner tone="error" text="Someone saved this document after you opened it. Your changes are still here and backed up in this browser.">
            <BannerButton onClick={() => void save.overwrite()}>Keep my version</BannerButton>
            <BannerButton onClick={save.discardAndReload}>Load latest (discard mine)</BannerButton>
          </Banner>
        )}
        {save.status === "error" && (
          <Banner tone="error" text={`${save.error ?? "Save failed."} Your changes are kept in this browser.`}>
            <BannerButton onClick={() => void save.save()}>Retry</BannerButton>
          </Banner>
        )}
        {notice?.kind === "restored" && (
          <Banner tone="info" text="Restored unsaved changes from this browser.">
            <BannerButton onClick={() => setNotice(null)}>Dismiss</BannerButton>
          </Banner>
        )}
        {notice?.kind === "stale" && (
          <Banner tone="info" text="Found unsaved changes from an earlier session, but the document has changed since.">
            <BannerButton onClick={() => { editor?.commands.setContent(notice.content, { emitUpdate: true }); setNotice(null); }}>
              Restore mine
            </BannerButton>
            <BannerButton onClick={() => { clearBackup(doc.id); setNotice(null); }}>Discard</BannerButton>
          </Banner>
        )}
      </div>

      <div className="flex-1 bg-slate-100 px-2 py-4 md:py-8">
        <div className="mx-auto min-h-[70vh] max-w-[816px] border border-slate-200 bg-white px-5 py-8 shadow-sm md:px-16 md:py-14">
          {editor ? (
            <EditorContent editor={editor} />
          ) : (
            <div aria-busy="true" aria-label="Loading editor" className="space-y-3">
              <div className="h-6 w-2/3 animate-pulse rounded bg-slate-200" />
              <div className="h-4 animate-pulse rounded bg-slate-100" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Banner({ tone, text, children }: { tone: "error" | "info"; text: string; children: React.ReactNode }) {
  const styles = tone === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-blue-200 bg-blue-50 text-blue-900";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`mb-2 flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-sm ${styles}`}>
      <span className="flex-1">{text}</span>
      {children}
    </div>
  );
}

function BannerButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="rounded-md border border-current/30 bg-white px-2.5 py-1 text-xs font-medium hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-blue-600">
      {children}
    </button>
  );
}
