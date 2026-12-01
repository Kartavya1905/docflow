// Idempotent demo initialization: run `npm run seed` any number of times.
// Uses the service-role key, so it must only ever run locally or in trusted CI.
import { createClient } from "@supabase/supabase-js";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../src/lib/demo-accounts";
import type { Database } from "../src/lib/database.types";

// 1. Admin client from env.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
const admin = createClient<Database>(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

// 2. Create or reset each demo user (confirmed email, known password).
async function ensureUser(email: string, name: string): Promise<string> {
  const { data: list, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (listError) throw listError;
  const existing = list.users.find((u) => u.email?.toLowerCase() === email);
  const attrs = { password: DEMO_PASSWORD, email_confirm: true, user_metadata: { display_name: name } };
  const { data, error } = existing
    ? await admin.auth.admin.updateUserById(existing.id, attrs)
    : await admin.auth.admin.createUser({ email, ...attrs });
  if (error || !data.user) throw error ?? new Error(`Could not upsert ${email}`);
  const { error: profileError } = await admin.from("profiles").update({ display_name: name }).eq("id", data.user.id);
  if (profileError) throw profileError;
  return data.user.id;
}

// 3. One sample document owned by Alice and shared with Bob.
const SAMPLE_TITLE = "Welcome to DocFlow";
const SAMPLE_CONTENT = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Welcome to DocFlow" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "This document is owned by Alice and " },
        { type: "text", marks: [{ type: "bold" }], text: "shared with Bob" },
        { type: "text", text: ". Carol cannot open it." },
      ],
    },
    {
      type: "bulletList",
      content: ["Edit and watch autosave", "Try the formatting toolbar", "Import a .txt file"].map((text) => ({
        type: "listItem",
        content: [{ type: "paragraph", content: [{ type: "text", text }] }],
      })),
    },
  ],
};

async function main() {
  const ids: Record<string, string> = {};
  for (const account of DEMO_ACCOUNTS) ids[account.email] = await ensureUser(account.email, account.name);
  const aliceId = ids["alice@example.com"];
  const bobId = ids["bob@example.com"];

  const { data: found, error: findError } = await admin
    .from("documents")
    .select("id")
    .eq("owner_id", aliceId)
    .eq("title", SAMPLE_TITLE)
    .limit(1);
  if (findError) throw findError;
  let docId = found[0]?.id;
  if (!docId) {
    const { data, error } = await admin
      .from("documents")
      .insert({ owner_id: aliceId, title: SAMPLE_TITLE, content: SAMPLE_CONTENT })
      .select("id")
      .single();
    if (error) throw error;
    docId = data.id;
  }

  const { error: shareError } = await admin
    .from("document_shares")
    .upsert({ document_id: docId, user_id: bobId }, { onConflict: "document_id,user_id", ignoreDuplicates: true });
  if (shareError) throw shareError;

  console.log(`Seeded ${DEMO_ACCOUNTS.length} demo users and sample document ${docId}.`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
