import { NextResponse } from "next/server";
import { dbErrorResponse, jsonError, parseJson, requireUser } from "@/lib/api";
import { canEditContent, canRename } from "@/lib/authz";
import { getDocument, updateDocument } from "@/lib/documents";
import { updateDocumentSchema, uuidSchema } from "@/lib/schemas";

const NOT_FOUND = "Document not found.";

// GET /api/documents/:id -> document with caller's role; 404 when missing OR not accessible.
export async function GET(_request: Request, ctx: RouteContext<"/api/documents/[id]">) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!uuidSchema.safeParse(id).success) return jsonError(404, NOT_FOUND);

  try {
    const doc = await getDocument(auth.supabase, id, auth.user.id);
    return doc ? NextResponse.json(doc) : jsonError(404, NOT_FOUND);
  } catch (error) {
    return dbErrorResponse(error as { code?: string });
  }
}

// PATCH /api/documents/:id { title?, content?, baseVersion? }
// - title: owner only (403 for shared editors)
// - content: owner or editor; 409 when baseVersion is stale, with the current version
export async function PATCH(request: Request, ctx: RouteContext<"/api/documents/[id]">) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!uuidSchema.safeParse(id).success) return jsonError(404, NOT_FOUND);
  const body = await parseJson(request, updateDocumentSchema);
  if (!body.ok) return body.response;

  try {
    // 1. Authorize against the caller's role.
    const current = await getDocument(auth.supabase, id, auth.user.id);
    if (!current) return jsonError(404, NOT_FOUND);
    if (body.data.title !== undefined && !canRename(current.role)) {
      return jsonError(403, "Only the owner can rename this document.");
    }
    if (body.data.content !== undefined && !canEditContent(current.role)) {
      return jsonError(403, "You cannot edit this document.");
    }

    // 2. Conditional update; no row back means the version moved on.
    const { data, error } = await updateDocument(auth.supabase, id, body.data);
    if (error) return dbErrorResponse(error);
    if (!data) {
      const latest = await getDocument(auth.supabase, id, auth.user.id);
      if (!latest) return jsonError(404, NOT_FOUND);
      return NextResponse.json(
        { error: "This document changed since you loaded it.", currentVersion: latest.version },
        { status: 409 },
      );
    }
    return NextResponse.json({ id: data.id, title: data.title, version: data.version, updatedAt: data.updated_at });
  } catch (error) {
    return dbErrorResponse(error as { code?: string });
  }
}
