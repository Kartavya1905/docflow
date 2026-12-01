// End-to-end smoke test against a running DocFlow deployment.
// Signs in the seeded demo users with @supabase/ssr (same cookie format as the app),
// then exercises the real HTTP API: auth, CRUD, versioned saves, import, sharing, authorization.
// Usage: node --env-file=.env.hosted.local scripts/smoke-live.mjs https://your-app.vercel.app
import { createServerClient } from "@supabase/ssr";

const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
const { NEXT_PUBLIC_SUPABASE_URL: SB_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: SB_KEY } = process.env;
if (!BASE || !SB_URL || !SB_KEY) {
  console.error("Usage: node --env-file=<env> scripts/smoke-live.mjs <base-url>");
  process.exit(1);
}
const PASSWORD = "DocFlow-demo-2026"; // public demo password (see README)

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures += 1;
};

// 1. Sign in through @supabase/ssr and capture the session cookies it would set.
async function login(email) {
  const jar = new Map();
  const supabase = createServerClient(SB_URL, SB_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { error } = await supabase.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw new Error(`login ${email}: ${error.message}`);
  const cookie = [...jar].map(([n, v]) => `${n}=${encodeURIComponent(v)}`).join("; ");
  const call = async (path, init = {}) => {
    const res = await fetch(BASE + path, { redirect: "manual", ...init, headers: { cookie, ...(init.headers ?? {}) } });
    const text = await res.text();
    let body = null;
    try { body = JSON.parse(text); } catch { body = text; }
    return { status: res.status, body, headers: res.headers };
  };
  const json = (path, method, data) =>
    call(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  return { supabase, call, json };
}

const doc = (text) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

// 2. Signed-out behaviour.
const anonPage = await fetch(`${BASE}/dashboard`, { redirect: "manual" });
check("signed-out page redirects to /login", anonPage.status === 307 && (anonPage.headers.get("location") ?? "").includes("/login"), `${anonPage.status}`);
const anonApi = await fetch(`${BASE}/api/documents`);
check("signed-out API returns 401", anonApi.status === 401, `${anonApi.status}`);
const loginPage = await fetch(`${BASE}/login`);
check("login page renders with security headers", loginPage.status === 200 && loginPage.headers.get("x-frame-options") === "DENY", `${loginPage.status}`);

const [alice, bob, carol] = await Promise.all(["alice", "bob", "carol"].map((u) => login(`${u}@example.com`)));
const created = [];

// 3. Owner flow.
const list = await alice.call("/api/documents");
check("Alice lists documents incl. seeded sample", list.status === 200 && list.body.owned.some((d) => d.title.startsWith("Welcome to DocFlow")));
const dash = await alice.call("/dashboard");
check("Alice dashboard page renders", dash.status === 200 && String(dash.body).includes("My documents"), `${dash.status}`);

const create = await alice.json("/api/documents", "POST", { title: "Smoke test doc" });
const id = create.body?.id;
if (id) created.push(id);
check("Alice creates a document", create.status === 201 && !!id, `${create.status}`);
const save = await alice.json(`/api/documents/${id}`, "PATCH", { content: doc("v2 from smoke"), baseVersion: 1 });
check("Alice saves content (version 1 -> 2)", save.status === 200 && save.body.version === 2, `${save.status}`);
const stale = await alice.json(`/api/documents/${id}`, "PATCH", { content: doc("stale"), baseVersion: 1 });
check("stale save rejected with 409", stale.status === 409 && stale.body.currentVersion === 2, `${stale.status}`);
const reopen = await alice.call(`/api/documents/${id}`);
check("reopened content is the saved version", reopen.status === 200 && JSON.stringify(reopen.body.content).includes("v2 from smoke"));
const rename = await alice.json(`/api/documents/${id}`, "PATCH", { title: "Smoke test doc (renamed)" });
check("owner can rename", rename.status === 200 && rename.body.title === "Smoke test doc (renamed)", `${rename.status}`);

// 4. Import.
const form = new FormData();
form.append("file", new File(["Line one\nline two\n\n<script>alert(1)</script>"], "Smoke import.txt", { type: "text/plain" }));
const imp = await alice.call("/api/import", { method: "POST", body: form });
if (imp.body?.id) created.push(imp.body.id);
const imported = imp.body?.id ? await alice.call(`/api/documents/${imp.body.id}`) : null;
check(
  "TXT import creates editable doc; HTML stays text",
  imp.status === 201 && imported?.body.title === "Smoke import" && imported.body.content.content.length === 2 &&
    imported.body.content.content[1].content[0].text === "<script>alert(1)</script>",
  `${imp.status}`,
);
const badForm = new FormData();
badForm.append("file", new File(["# md"], "notes.md", { type: "text/markdown" }));
check("non-TXT import rejected (415)", (await alice.call("/api/import", { method: "POST", body: badForm })).status === 415);

// 5. Sharing rules.
const share = await alice.json(`/api/documents/${id}/shares`, "POST", { email: "Bob@Example.com" });
check("owner shares with Bob", share.status === 201, `${share.status}`);
check("duplicate share rejected (409)", (await alice.json(`/api/documents/${id}/shares`, "POST", { email: "bob@example.com" })).status === 409);
check("self share rejected (400)", (await alice.json(`/api/documents/${id}/shares`, "POST", { email: "alice@example.com" })).status === 400);
check("unknown user rejected (404)", (await alice.json(`/api/documents/${id}/shares`, "POST", { email: "nobody@example.com" })).status === 404);

// 6. Shared editor.
const bobList = await bob.call("/api/documents");
check("Bob sees it under Shared with me", bobList.body.shared?.some((d) => d.id === id));
const bobDoc = await bob.call(`/api/documents/${id}`);
check("Bob opens it as editor", bobDoc.status === 200 && bobDoc.body.role === "editor");
const bobSave = await bob.json(`/api/documents/${id}`, "PATCH", { content: doc("edited by Bob"), baseVersion: bobDoc.body.version });
check("Bob can edit content", bobSave.status === 200, `${bobSave.status}`);
check("Bob cannot rename (403)", (await bob.json(`/api/documents/${id}`, "PATCH", { title: "Bob's title" })).status === 403);
check("Bob cannot manage sharing (403)", (await bob.json(`/api/documents/${id}/shares`, "POST", { email: "carol@example.com" })).status === 403);
const aliceSees = await alice.call(`/api/documents/${id}`);
check("Alice sees Bob's edit", JSON.stringify(aliceSees.body.content).includes("edited by Bob"));

// 7. Outsider.
check("Carol cannot read (404)", (await carol.call(`/api/documents/${id}`)).status === 404);
check("Carol cannot edit (404)", (await carol.json(`/api/documents/${id}`, "PATCH", { title: "x" })).status === 404);
check("Carol direct URL shows not-found (404)", (await carol.call(`/doc/${id}`)).status === 404);

// 8. Cleanup (owner delete is allowed by RLS).
for (const docId of created) await alice.supabase.from("documents").delete().eq("id", docId);
const gone = await alice.call(`/api/documents/${id}`);
check("cleanup removed smoke documents", gone.status === 404);

console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
