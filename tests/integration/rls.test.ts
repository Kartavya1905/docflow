// Authorization integration test against a real Supabase database (local CLI stack or hosted).
// It talks to Postgres through PostgREST with each demo user's own session, bypassing the
// Next.js API, to prove the database itself enforces ownership and sharing rules.
// Requires: `npm run db:start` + `npm run seed`. Skipped when Supabase env vars are missing.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { DEMO_PASSWORD } from "@/lib/demo-accounts";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Rely on the process environment (CI).
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

type Client = SupabaseClient<Database>;
const newClient = () => createClient<Database>(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });

async function signIn(email: string): Promise<{ db: Client; id: string }> {
  const db = newClient();
  const { data, error } = await db.auth.signInWithPassword({ email, password: DEMO_PASSWORD });
  if (error || !data.user) throw new Error(`Sign-in failed for ${email}; run \`npm run seed\`. ${error?.message ?? ""}`);
  return { db, id: data.user.id };
}

const paragraph = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

describe.skipIf(!url || !key)("database authorization (RLS + triggers)", () => {
  let alice: { db: Client; id: string };
  let bob: { db: Client; id: string };
  let carol: { db: Client; id: string };
  let docId: string;

  beforeAll(async () => {
    [alice, bob, carol] = await Promise.all([
      signIn("alice@example.com"),
      signIn("bob@example.com"),
      signIn("carol@example.com"),
    ]);
    const { data, error } = await alice.db
      .from("documents")
      .insert({ owner_id: alice.id, title: "RLS test doc", content: paragraph("secret") })
      .select("id,version")
      .single();
    if (error) throw error;
    docId = data.id;
    expect(data.version).toBe(1);
  });

  afterAll(async () => {
    if (docId) await alice.db.from("documents").delete().eq("id", docId);
  });

  it("anonymous clients cannot read documents", async () => {
    const { data } = await newClient().from("documents").select("id").eq("id", docId);
    expect(data ?? []).toHaveLength(0);
  });

  it("an unshared user can neither read nor modify the document", async () => {
    const read = await carol.db.from("documents").select("id").eq("id", docId);
    expect(read.data).toHaveLength(0);

    const update = await carol.db.from("documents").update({ title: "hijacked" }).eq("id", docId).select("id");
    expect(update.data ?? []).toHaveLength(0);

    const selfShare = await carol.db.from("document_shares").insert({ document_id: docId, user_id: carol.id });
    expect(selfShare.error?.code).toBe("42501");
  });

  it("users cannot create documents owned by someone else", async () => {
    const { error } = await carol.db.from("documents").insert({ owner_id: alice.id, title: "forged" });
    expect(error?.code).toBe("42501");
  });

  it("the owner can share; duplicate and self shares are rejected", async () => {
    expect((await alice.db.from("document_shares").insert({ document_id: docId, user_id: bob.id })).error).toBeNull();

    const duplicate = await alice.db.from("document_shares").insert({ document_id: docId, user_id: bob.id });
    expect(duplicate.error?.code).toBe("23505");

    const self = await alice.db.from("document_shares").insert({ document_id: docId, user_id: alice.id });
    expect(self.error?.code).toBe("23514");
  });

  it("a shared user can read and edit content; version increments", async () => {
    const read = await bob.db.from("documents").select("version").eq("id", docId).single();
    expect(read.error).toBeNull();

    const saved = await bob.db
      .from("documents")
      .update({ content: paragraph("edited by bob") })
      .eq("id", docId)
      .eq("version", read.data!.version)
      .select("version")
      .single();
    expect(saved.error).toBeNull();
    expect(saved.data!.version).toBe(read.data!.version + 1);
  });

  it("a stale conditional save matches no row (no silent overwrite)", async () => {
    const stale = await alice.db
      .from("documents")
      .update({ content: paragraph("stale write") })
      .eq("id", docId)
      .eq("version", 1)
      .select("id");
    expect(stale.data ?? []).toHaveLength(0);
  });

  it("a shared user cannot rename, manage sharing or delete", async () => {
    const rename = await bob.db.from("documents").update({ title: "renamed by bob" }).eq("id", docId);
    expect(rename.error?.code).toBe("42501");

    const share = await bob.db.from("document_shares").insert({ document_id: docId, user_id: carol.id });
    expect(share.error?.code).toBe("42501");

    const unshare = await bob.db.from("document_shares").delete().eq("document_id", docId).select("user_id");
    expect(unshare.data ?? []).toHaveLength(0);

    const del = await bob.db.from("documents").delete().eq("id", docId).select("id");
    expect(del.data ?? []).toHaveLength(0);
  });

  it("ownership cannot be transferred, even by the owner", async () => {
    const { error } = await alice.db.from("documents").update({ owner_id: bob.id }).eq("id", docId);
    expect(error?.code).toBe("42501");
  });

  it("revoking a share removes access", async () => {
    await alice.db.from("document_shares").delete().eq("document_id", docId).eq("user_id", bob.id);
    const read = await bob.db.from("documents").select("id").eq("id", docId);
    expect(read.data).toHaveLength(0);
  });
});
