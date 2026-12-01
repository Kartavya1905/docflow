import { NextResponse } from "next/server";
import { dbErrorResponse, parseJson, requireUser } from "@/lib/api";
import { createDocument, listDocuments } from "@/lib/documents";
import { createDocumentSchema } from "@/lib/schemas";

// GET /api/documents -> { owned, shared }
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    return NextResponse.json(await listDocuments(auth.supabase, auth.user.id));
  } catch (error) {
    return dbErrorResponse(error as { code?: string });
  }
}

// POST /api/documents { title? } -> 201 { id }
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const body = await parseJson(request, createDocumentSchema);
  if (!body.ok) return body.response;

  const { id, error } = await createDocument(auth.supabase, auth.user.id, body.data.title);
  if (error || !id) return dbErrorResponse(error ?? {});
  return NextResponse.json({ id }, { status: 201 });
}
