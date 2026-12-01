import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { Person } from "@/lib/documents";

// Data access for document sharing (user-scoped client; RLS lets only owners manage shares).

type Client = SupabaseClient<Database>;
export type ShareEntry = Person & { sharedAt: string };

/** 1. People a document is shared with. */
export async function listShares(supabase: Client, documentId: string): Promise<ShareEntry[]> {
  const { data, error } = await supabase
    .from("document_shares")
    .select("created_at,user:profiles(id,email,display_name)")
    .eq("document_id", documentId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data.flatMap((row) =>
    row.user
      ? [{ id: row.user.id, email: row.user.email, displayName: row.user.display_name || row.user.email, sharedAt: row.created_at }]
      : [],
  );
}

/** 2. Exact email lookup via security-definer RPC (no user directory exposed). */
export async function findUserByEmail(supabase: Client, email: string): Promise<Person | null> {
  const { data, error } = await supabase.rpc("find_profile_by_email", { p_email: email });
  if (error) throw error;
  const row = data?.[0];
  return row ? { id: row.id, email: row.email, displayName: row.display_name || row.email } : null;
}

/** 3. Grant / revoke access. Constraint errors are returned for the caller to map. */
export async function addShare(supabase: Client, documentId: string, userId: string) {
  const { error } = await supabase.from("document_shares").insert({ document_id: documentId, user_id: userId });
  return { error };
}

export async function removeShare(supabase: Client, documentId: string, userId: string) {
  const { data, error } = await supabase
    .from("document_shares")
    .delete()
    .eq("document_id", documentId)
    .eq("user_id", userId)
    .select("user_id");
  return { removed: (data?.length ?? 0) > 0, error };
}
