# DocFlow architecture

## Overview

```mermaid
flowchart LR
  B["Browser<br/>React 19 + Tiptap editor"] -- "fetch JSON / multipart" --> RH["Next.js Route Handlers<br/>/api/documents, /api/import"]
  B -- "page requests" --> P["proxy.ts<br/>session refresh + redirects"] --> SC["Server Components<br/>dashboard, doc page"]
  RH --> L["src/lib<br/>Zod schemas · authz rules · data access"]
  SC --> L
  L -- "user-scoped Supabase client (JWT)" --> PG[("Supabase Postgres<br/>RLS + triggers")]
  B -. "login (server action)" .-> AUTH["Supabase Auth"]
```

- **One deployable app.** Next.js serves UI, Server Components and JSON route handlers. There are no extra services.
- **The app never uses the service-role key.** Every query runs as the signed-in user, so Postgres RLS applies to all reads and writes. The service key is only used by `scripts/seed.ts` and `hosted:setup`.
- **Layers:**
  - UI: `src/app`, `src/components`.
  - Validation: `src/lib/schemas.ts`, `src/lib/import.ts`.
  - Authorization rules: `src/lib/authz.ts`.
  - Data access: `src/lib/documents.ts`, `src/lib/shares.ts`.
  - Database rules: `supabase/migrations`.

## Data model

| Table | Columns | Integrity |
|---|---|---|
| `profiles` | `id` (FK → `auth.users`, cascade), `email` (unique), `display_name` | Created by an `auth.users` insert trigger |
| `documents` | `id`, `owner_id` (FK → profiles), `title` (1–200 chars), `content` (jsonb, ≤ 2 MB), `version`, timestamps | Index `(owner_id, updated_at desc)` |
| `document_shares` | `document_id` (FK, cascade), `user_id` (FK), `created_at` | PK `(document_id, user_id)` prevents duplicates; index on `user_id` |

Triggers:
- `documents_before_update`:
  - blocks changing `id`, `owner_id` or `created_at`, and blocks renames by anyone but the owner;
  - bumps `version` only when `content` changes, and always sets `updated_at`.
- `document_shares_before_insert`: rejects sharing a document with its owner.

## Authorization

The same rules are enforced in two places:

| Rule | Route handler (`authz.ts`) | Database |
|---|---|---|
| Read/edit content: owner or shared user | `canEditContent` → else 404 | RLS `documents_select/update` (`owner_id = auth.uid() or is_shared_with_me(id)`) |
| Rename: owner only | `canRename` → 403 | Trigger raises `42501` |
| Manage sharing: owner only | `canManageSharing` → 403 | RLS on `document_shares` via `is_document_owner()` |
| No duplicate / self share | `checkShare` → 409 / 400 | PK `23505` / trigger `23514` |
| Ownership immutable | Not accepted by any schema | Trigger raises `42501` |
| Find users to share with | Exact-email RPC only | `find_profile_by_email` (security definer); profiles otherwise visible only to related users |

- **Missing and forbidden look the same.** A missing document and one without access both return 404, so document IDs can't be probed.
- **`proxy.ts` only refreshes sessions and redirects signed-out page views.** APIs return 401 themselves.
- **RLS gotcha found during development.** A policy helper that reads `documents` can't see a row inserted in the same statement, so `INSERT … RETURNING` failed. The policies therefore test `owner_id` directly and only look up shares through a helper.

## Save flow and stale-write protection

```mermaid
sequenceDiagram
  participant E as Editor
  participant H as useDocumentSave
  participant API as PATCH /api/documents/:id
  participant DB as Postgres
  E->>H: onChange(json) (each edit)
  H->>H: debounce 1.5 s (Ctrl+S flushes now)
  H->>H: localStorage backup
  H->>API: { content, baseVersion }  (one request in flight)
  API->>DB: UPDATE … WHERE id = ? AND version = baseVersion
  alt row updated
    DB-->>API: version + 1
    API-->>H: 200 { version }
    H->>H: clear backup if no newer edits, else schedule next save
  else no row (version moved on)
    API-->>H: 409 { currentVersion }
    H->>E: conflict banner: Keep mine (re-save on latest version) / Load latest
  end
```

- **Ordering.** Only one save request is ever in flight. The newest content waits in memory, so responses can't arrive out of order.
- **Failures.** Network errors and 5xx responses keep the content in the editor and in a localStorage backup.
- **Recovery on reload.**
  - If the backup was made against the current server version, it is restored automatically.
  - Otherwise the user can choose Restore or Discard.
  - `beforeunload` warns when there are unsaved changes.

## Import flow

`POST /api/import` (multipart) runs these checks and steps in order:
1. auth;
2. early `content-length` cap;
3. extension `.txt`;
4. MIME `text/plain`, empty or octet-stream;
5. size between 1 byte and 1 MB;
6. `TextDecoder('utf-8', { fatal: true })`;
7. reject NUL bytes;
8. normalize line endings and strip control characters;
9. split into paragraphs on blank lines, with single newlines as `hardBreak`;
10. Zod-validate the resulting document;
11. insert as owner.

Text never passes through an HTML parser.

## Key decisions and tradeoffs

| Decision | Why | Tradeoff |
|---|---|---|
| Save-based editing with optimistic concurrency | Reliable within the timebox; no CRDT infrastructure | Concurrent edits conflict instead of merging; no live cursors |
| RLS + app-level checks | Direct database calls with the browser key are still safe | Rules exist in two places, kept small and tested at both levels |
| Store Tiptap JSON (`jsonb`) with an allow-listed Zod schema | Lossless formatting; no HTML sanitizing needed | Rendering requires the same Tiptap schema |
| Server Components call the data layer directly; client components call the API | No extra round trip for page loads | Two entry points into the data layer, both user-scoped |
| `cacheComponents` off, doc links not prefetched | Fully dynamic, per-user data; always fresh reopen | No static caching benefits |
| Native `<dialog>`, hand-written toolbar, no UI kit | Accessible focus handling with zero extra dependencies | Fewer prebuilt components |
| Login only, seeded demo users | Reviewers need no account; avoids email rate limits | No sign-up flow |
| Local Supabase via Docker for development | Free, offline, reproducible migrations | Requires Docker locally |
