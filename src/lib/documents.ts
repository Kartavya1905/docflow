import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/database.types";
import { resolveRole, type DocumentRole } from "@/lib/authz";
import type { TiptapDoc } from "@/lib/schemas";

// Data access for documents. Always called with the user-scoped client, so RLS applies.

type Client = SupabaseClient<Database>;

export type Person = { id: string; email: string; displayName: string };
export type DocumentSummary = { id: string; title: string; updatedAt: string; owner: Person };
export type DocumentDetail = DocumentSummary & { content: TiptapDoc; version: number; role: DocumentRole };

// documents -> profiles has two paths (owner FK, and via shares), so name the FK explicitly.
const OWNER = "owner:profiles!documents_owner_id_fkey(id,email,display_name)";

type OwnerRow = { id: string; email: string; display_name: string } | null;
const toPerson = (row: OwnerRow): Person => ({
  id: row?.id ?? "",
  email: row?.email ?? "",
  displayName: row?.display_name || row?.email || "Unknown",
});

/** 1. Dashboard lists: RLS returns owned + shared rows; split them by owner. */
export async function listDocuments(supabase: Client, userId: string) {
  const { data, error } = await supabase
    .from("documents")
    .select(`id,title,updated_at,owner_id,${OWNER}`)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw error;

  const owned: DocumentSummary[] = [];
  const shared: DocumentSummary[] = [];
  for (const row of data) {
    const summary = { id: row.id, title: row.title, updatedAt: row.updated_at, owner: toPerson(row.owner) };
    (row.owner_id === userId ? owned : shared).push(summary);
  }
  return { owned, shared };
}

/** 2. One document, or null when it does not exist or the user has no access (indistinguishable by design). */
export async function getDocument(supabase: Client, id: string, userId: string): Promise<DocumentDetail | null> {
  const { data, error } = await supabase
    .from("documents")
    .select(`id,title,content,version,updated_at,owner_id,${OWNER}`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  // RLS only returned the row because the user is the owner or a share grantee.
  const role = resolveRole(data.owner_id, userId, data.owner_id !== userId);
  if (!role) return null;
  return {
    id: data.id,
    title: data.title,
    updatedAt: data.updated_at,
    owner: toPerson(data.owner),
    content: data.content as unknown as TiptapDoc, // validated with tiptapDocSchema on every write
    version: data.version,
    role,
  };
}

/** 3. Create a document owned by the caller. */
export async function createDocument(supabase: Client, userId: string, title?: string, content?: TiptapDoc) {
  const { data, error } = await supabase
    .from("documents")
    .insert({ owner_id: userId, title: title ?? "Untitled document", ...(content ? { content: content as unknown as NonNullable<Json> } : {}) })
    .select("id")
    .single();
  return { id: data?.id ?? null, error };
}

/**
 * 4. Update title and/or content. Content saves are conditional on `baseVersion`
 * (optimistic concurrency): a stale save matches no row and returns null.
 */
export async function updateDocument(
  supabase: Client,
  id: string,
  changes: { title?: string; content?: TiptapDoc; baseVersion?: number },
) {
  let query = supabase
    .from("documents")
    .update({
      ...(changes.title !== undefined ? { title: changes.title } : {}),
      ...(changes.content !== undefined ? { content: changes.content as unknown as NonNullable<Json> } : {}),
    })
    .eq("id", id);
  if (changes.content !== undefined && changes.baseVersion !== undefined) query = query.eq("version", changes.baseVersion);

  const { data, error } = await query.select("id,title,version,updated_at").maybeSingle();
  return { data, error };
}
