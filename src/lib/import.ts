import { tiptapDocSchema, type TiptapDoc, type TiptapNode } from "@/lib/schemas";

// Plain-text import: validate an uploaded .txt and convert it to Tiptap JSON.
// The text only ever becomes `text` nodes, so imported HTML/script is inert.

export const MAX_IMPORT_BYTES = 1024 * 1024; // 1 MB
const ALLOWED_MIME = new Set(["text/plain", "", "application/octet-stream"]);

export type ImportResult =
  | { ok: true; title: string; content: TiptapDoc }
  | { ok: false; status: 400 | 413 | 415; error: string };

/** 1. Title from the filename: drop path + extension, tidy whitespace. */
export function titleFromFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const title = base.replace(/\.txt$/i, "").replace(/\s+/g, " ").trim().slice(0, 200).trim();
  return title || "Imported document";
}

/** 2. Blank lines separate paragraphs; single newlines become hard breaks. */
export function textToTiptapDoc(text: string): TiptapDoc {
  const normalized = text
    .replace(/^﻿/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");

  const paragraphs: TiptapNode[] = normalized
    .split(/\n[ \t]*\n+/)
    .map((block) => block.replace(/^\n+|\n+$/g, ""))
    .filter((block) => block.trim().length > 0)
    .map((block) => {
      const content: TiptapNode[] = [];
      block.split("\n").forEach((line, i) => {
        if (i > 0) content.push({ type: "hardBreak" });
        if (line.length > 0) content.push({ type: "text", text: line });
      });
      return { type: "paragraph", content };
    });

  return { type: "doc", content: paragraphs.length ? paragraphs : [{ type: "paragraph" }] };
}

/** 3. Full server-side validation of an uploaded file. */
export function parseTextImport(file: { name: string; size: number; type: string; bytes: Uint8Array }): ImportResult {
  if (!/\.txt$/i.test(file.name)) return { ok: false, status: 415, error: "Only .txt files can be imported." };
  if (!ALLOWED_MIME.has(file.type.split(";")[0].trim().toLowerCase())) {
    return { ok: false, status: 415, error: "Only plain-text files can be imported." };
  }
  if (file.size === 0 || file.bytes.byteLength === 0) return { ok: false, status: 400, error: "The file is empty." };
  if (file.size > MAX_IMPORT_BYTES || file.bytes.byteLength > MAX_IMPORT_BYTES) {
    return { ok: false, status: 413, error: "The file is larger than 1 MB." };
  }

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(file.bytes);
  } catch {
    return { ok: false, status: 400, error: "The file is not valid UTF-8 text." };
  }
  if (text.includes("\u0000")) return { ok: false, status: 400, error: "The file looks like binary data, not text." };

  const content = textToTiptapDoc(text);
  if (!tiptapDocSchema.safeParse(content).success) {
    return { ok: false, status: 413, error: "The file has too many lines to import." };
  }
  return { ok: true, title: titleFromFilename(file.name), content };
}
