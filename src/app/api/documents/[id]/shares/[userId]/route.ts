import { NextResponse } from "next/server";
import { dbErrorResponse, jsonError, requireUser } from "@/lib/api";
import { canManageSharing } from "@/lib/authz";
import { getDocument } from "@/lib/documents";
import { removeShare } from "@/lib/shares";
import { uuidSchema } from "@/lib/schemas";

// DELETE /api/documents/:id/shares/:userId -> 204 (owner only)
export async function DELETE(_request: Request, ctx: RouteContext<"/api/documents/[id]/shares/[userId]">) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { id, userId } = await ctx.params;
  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(userId).success) {
    return jsonError(404, "Not found.");
  }

  try {
    const doc = await getDocument(auth.supabase, id, auth.user.id);
    if (!doc) return jsonError(404, "Document not found.");
    if (!canManageSharing(doc.role)) return jsonError(403, "Only the owner can manage sharing.");

    const { removed, error } = await removeShare(auth.supabase, id, userId);
    if (error) return dbErrorResponse(error);
    if (!removed) return jsonError(404, "That user does not have access.");
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return dbErrorResponse(error as { code?: string });
  }
}
