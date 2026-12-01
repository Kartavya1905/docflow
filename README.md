# DocFlow

A lightweight collaborative document editor: create rich-text documents, autosave them safely, import `.txt` files and share documents with other users.

**Live product:** https://docflow-sandy-beta.vercel.app · **Walkthrough video:** https://youtu.be/ofLzHYL42Xc

## Demo accounts

No sign-up needed. The login page has one-click "Use" buttons for each account.

| Email | Password | Role in the seeded data |
|---|---|---|
| `alice@example.com` | `DocFlow-demo-2026` | Owns "Welcome to DocFlow" |
| `bob@example.com` | `DocFlow-demo-2026` | "Welcome to DocFlow" is shared with Bob |
| `carol@example.com` | `DocFlow-demo-2026` | No access (use to test rejection and sharing) |

These credentials are intentionally public; they only unlock demo data.

## Features

- **Dashboard:** "My documents" and "Shared with me" with title, owner and last-updated time; create and reopen documents.
- **Editor (Tiptap v3):** bold, italic, underline, H1–H3, bulleted and numbered lists, undo/redo; toolbar shows active formats and supports arrow-key navigation.
- **Saving:** manual save (button or Ctrl/Cmd+S) and 1.5 s debounced autosave with Saving / Saved / Unsaved / Failed / Conflict indicators.
  - Saves are sent one at a time and carry a `baseVersion`. A stale save gets **409** and never overwrites newer content.
  - Failed or conflicting saves keep the content in the editor and in a `localStorage` backup, which is restored on reload.
- **Rename:** owner only.
- **Import:** UTF-8 `.txt` up to 1 MB becomes a new document.
  - Blank lines separate paragraphs; single newlines become line breaks. The title comes from the filename.
  - Type, size, encoding and binary content are validated on the server. Text is stored only as text nodes, never parsed as HTML.
- **Sharing:** owners add existing users by email and remove them.
  - Shared users can read and edit content, but only the owner can rename or manage sharing.
  - Duplicate shares and self-shares are rejected.
- **Authorization in two layers:** route handlers check the caller's role, and Postgres row-level security plus triggers enforce the same rules for any direct database access. A missing document and a forbidden one both return 404.
- **States:** loading skeletons, empty states, error boundary, not-found page, inline errors, `aria-live` save status, keyboard-accessible dialog and toolbar.

## Tech stack

Next.js 16 (App Router, Route Handlers, `proxy.ts`), React 19, TypeScript (strict), Tailwind CSS 4, Lucide, Tiptap 3 (open-source StarterKit), Supabase (Postgres + Auth, `@supabase/ssr`), Zod 4, Vitest 5. Everything used is free or open source.

## Run locally

Prerequisites: Node.js 24 (recommended; developed on 24.22) or 22.12+, the minimum required by Vitest and supabase-js, and Docker (for the local Supabase stack, no Supabase account needed).

```bash
npm install
npm run db:start        # starts local Supabase in Docker and applies supabase/migrations
cp .env.example .env.local   # then paste the API URL, publishable key and secret key printed by db:start
npm run seed            # creates the demo accounts + sample document (idempotent)
npm run dev             # http://localhost:3400
```

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js dev server, production build, production server (port 3400) |
| `npm run lint` | ESLint |
| `npm run typecheck` | `next typegen` + `tsc --noEmit` |
| `npm test` | Vitest: 36 unit tests + 9 database authorization integration tests |
| `npm run seed` | Idempotent demo data (uses the secret key from `.env.local`) |
| `npm run db:reset` | Recreate the local database from migrations (run `seed` afterwards) |
| `npm run db:types` | Regenerate `src/lib/database.types.ts` from the local schema |
| `npm run hosted:setup` | Apply migrations + seed a hosted Supabase project (reads `.env.hosted.local`) |
| `npm run smoke -- <url>` | Live end-to-end API smoke test (26 checks) against a deployment, using the demo accounts |

The integration tests (`tests/integration/rls.test.ts`) sign in as each demo user and talk to Postgres directly. They need the local stack running and seeded, and are skipped when Supabase env vars are absent.

## Environment variables

See [`.env.example`](.env.example).

| Variable | Where it is used |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | App, seed and tests |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | App and tests. Browser-safe; RLS enforces access |
| `SUPABASE_SERVICE_ROLE_KEY` | Seed script only. **Never** set it in Vercel or expose it to the app |
| `SUPABASE_DB_URL` | `hosted:setup` only |

## Deploy (free tiers)

The live deployment uses Vercel Hobby and Supabase Free: https://docflow-sandy-beta.vercel.app

1. Create a free Supabase project. In Authentication > Sign In / Providers, turn off "Allow new users to sign up" (the app has no sign-up flow).
2. Apply the three files in `supabase/migrations` in order. Use either:
   - `npm run hosted:setup` with `SUPABASE_DB_URL` (Session pooler string) in `.env.hosted.local`, or
   - the Supabase SQL editor.

   Migration `…003_grants.sql` matters: new hosted projects don't auto-grant table privileges to the API roles.
3. Put the project URL, publishable key and secret key in `.env.hosted.local` and run `npx tsx --env-file=.env.hosted.local scripts/seed.ts` (idempotent).
4. Import the GitHub repo in Vercel with the Next.js preset. Set only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, then deploy.
5. Verify with `npm run smoke -- https://<your-app>.vercel.app`.

## Project structure

```
src/app/            routes: login, (app)/dashboard, (app)/doc/[id], api/documents/**, api/import
src/components/     app shell pieces, dashboard list, import button, editor/ (editor, toolbar, title, save status, share dialog, save hook)
src/lib/            authz rules, Zod schemas, import parser, data access (documents, shares), Supabase clients, API helpers
src/proxy.ts        session refresh + optimistic page redirects
supabase/migrations schema, constraints, indexes, triggers, RLS policies, RPC
scripts/            seed.ts (demo data), setup-hosted.mjs
tests/              unit/ and integration/
```

## Known limitations

- **No real-time co-editing.** Concurrent edits are detected through versioning, not merged.
  - When two people edit the same document, the second save gets a conflict banner with "Keep my version" (overwrite) or "Load latest (discard mine)".
  - Other users' changes appear only after reload.
- Sharing grants edit access only; there is no read-only role.
- Email lookup is exact-match. A signed-in user can learn whether an email has an account.
- No document deletion UI (the database allows owners to delete).
- The share dialog keeps the title it loaded with until the page is reloaded after a rename.
- Supabase free projects pause after about a week of inactivity, and the first request after a pause can fail until it is resumed.
- Import supports `.txt` only (no DOCX/PDF, by scope).
