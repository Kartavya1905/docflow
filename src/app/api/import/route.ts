import { NextResponse } from "next/server";
import { dbErrorResponse, jsonError, requireUser } from "@/lib/api";
import { createDocument } from "@/lib/documents";
import { MAX_IMPORT_BYTES, parseTextImport } from "@/lib/import";

// POST /api/import (multipart, field "file") -> 201 { id }
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  // 1. Cheap early rejection before buffering an oversized body.
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_IMPORT_BYTES + 64 * 1024) return jsonError(413, "The file is larger than 1 MB.");

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return jsonError(400, "Upload a .txt file using the \"file\" field.");
  }
  if (!(file instanceof File)) return jsonError(400, "Upload a .txt file using the \"file\" field.");

  // 2. Validate type, size, encoding; convert to text-only Tiptap JSON.
  const parsed = parseTextImport({
    name: file.name,
    size: file.size,
    type: file.type,
    bytes: new Uint8Array(await file.arrayBuffer()),
  });
  if (!parsed.ok) return jsonError(parsed.status, parsed.error);

  // 3. Create the document owned by the caller.
  const { id, error } = await createDocument(auth.supabase, auth.user.id, parsed.title, parsed.content);
  if (error || !id) return dbErrorResponse(error ?? {});
  return NextResponse.json({ id, title: parsed.title }, { status: 201 });
}
