import { NextResponse } from "next/server";
import { dbErrorResponse, jsonError, parseJson, requireUser } from "@/lib/api";
import { canManageSharing, checkShare } from "@/lib/authz";
import { getDocument } from "@/lib/documents";
import { addShare, findUserByEmail, listShares } from "@/lib/shares";
import { shareRequestSchema, uuidSchema } from "@/lib/schemas";

const NOT_FOUND = "Document not found.";

// Shared by GET/POST: authenticate, then resolve the caller's role on the document.
async function ownerContext(ctx: RouteContext<"/api/documents/[id]/shares">) {
  const auth = await requireUser();
  if (!auth.ok) return { ok: false as const, response: auth.response };
  const { id } = await ctx.params;
  if (!uuidSchema.safeParse(id).success) return { ok: false as const, response: jsonError(404, NOT_FOUND) };
  const doc = await getDocument(auth.supabase, id, auth.user.id);
  if (!doc) return { ok: false as const, response: jsonError(404, NOT_FOUND) };
  if (!canManageSharing(doc.role)) {
    return { ok: false as const, response: jsonError(403, "Only the owner can manage sharing.") };
  }
  return { ok: true as const, supabase: auth.supabase, user: auth.user, doc };
}

// GET /api/documents/:id/shares -> { shares } (owner only)
export async function GET(_request: Request, ctx: RouteContext<"/api/documents/[id]/shares">) {
  try {
    const c = await ownerContext(ctx);
    if (!c.ok) return c.response;
    return NextResponse.json({ shares: await listShares(c.supabase, c.doc.id) });
  } catch (error) {
    return dbErrorResponse(error as { code?: string });
  }
}

// POST /api/documents/:id/shares { email } -> 201 { share }
// 403 non-owner · 404 unknown user · 400 self-share · 409 duplicate
export async function POST(request: Request, ctx: RouteContext<"/api/documents/[id]/shares">) {
  try {
    const c = await ownerContext(ctx);
    if (!c.ok) return c.response;
    const body = await parseJson(request, shareRequestSchema);
    if (!body.ok) return body.response;

    const target = await findUserByEmail(c.supabase, body.data.email);
    const existing = await listShares(c.supabase, c.doc.id);
    const check = checkShare({
      role: c.doc.role,
      ownerId: c.doc.owner.id,
      targetUserId: target?.id ?? null,
      existingShareUserIds: existing.map((s) => s.id),
    });
    if (!check.ok) return jsonError(check.status, check.error);

    // DB unique key + trigger still guard against races (mapped to 409 / 400).
    const { error } = await addShare(c.supabase, c.doc.id, target!.id);
    if (error) {
      return error.code === "23505"
        ? jsonError(409, "This document is already shared with that user.")
        : dbErrorResponse(error);
    }
    return NextResponse.json({ share: target }, { status: 201 });
  } catch (error) {
    return dbErrorResponse(error as { code?: string });
  }
}
