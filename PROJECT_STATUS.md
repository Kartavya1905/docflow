# DocFlow – Project Status

## Milestones
| # | Objective | Status |
|---|---|---|
| 1 | Scaffold, schema, RLS, seed, auth | Done (verified 2026-12-01) |
| 2 | Dashboard + document API | Done (verified 2026-12-01) |
| 3 | Editor + save/autosave/concurrency | Done (verified 2026-12-01) |
| 4 | TXT import + sharing | Done (verified 2026-12-01) |
| 5 | Tests + hardening | Done (verified 2026-12-01) |
| 6 | Deploy + deliverables | Deployed + verified 2026-12-01; walkthrough video pending (owner) |

## Decisions
- Next.js 16.4 (App Router): `src/proxy.ts` replaces middleware; `cacheComponents` disabled (fully dynamic, cookie-auth app).
- Local dev uses the Supabase CLI stack in Docker (free, no account). Dev server port 3400; Supabase API 54321, DB 54322.
- Auth: email/password, sign-up disabled; reviewers use seeded demo accounts (`src/lib/demo-accounts.ts`).
- Authz in two layers: route handlers + RLS. Trigger blocks owner/id changes, rename by non-owner; server-owned `version` (bumped on content change) for stale-save rejection.
- Sharing lookup via `find_profile_by_email` RPC (exact match, no user directory).
- Service-role key used only by `scripts/seed.ts` and integration tests, never by the app.
- Commits use the GitHub noreply email.
- RLS document policies test `owner_id` directly + `is_shared_with_me()` (a helper reading `documents` breaks INSERT ... RETURNING).
- PATCH /api/documents/:id: title owner-only (403), content needs baseVersion; stale -> 409 {currentVersion}. Missing and forbidden both 404.
- Editor save pipeline (`use-document-save.ts`): 1.5s debounce, one request in flight, baseVersion; 409 -> conflict banner (keep mine / load latest); failures keep content + localStorage backup, auto-restored on reload when baseVersion matches.
- Windows dev: if CSS edits are not picked up, stop the server and delete `.next/dev`.
- Import: .txt + text/plain|empty|octet-stream MIME, <=1 MB, fatal UTF-8 decode, no NUL; blank line = paragraph, newline = hardBreak; text nodes only. Shares API: GET/POST /api/documents/:id/shares, DELETE .../shares/:userId (owner only; 403 for editors, 404 for no access).
- Tests: `npm test` = 36 unit + 9 RLS integration (needs local stack + seed; skipped without env). Production check: `npm run build` + `next start -p 3401`.
- Toolbar buttons preventDefault on mousedown (editor keeps focus/selection). Doc links use prefetch={false}.
- Browser-pane testing caveat: when the pane is hidden, rAF stalls (Suspense reveal + Tiptap focus wait) until a screenshot repaints; not an app bug.
- Hosted Supabase needs migration 003 (explicit API role grants). Public sign-ups disabled in Supabase Auth. Secrets live only in git-ignored .env.local / .env.hosted.local.

## Blockers
- None. Remaining owner tasks: record 3-5 min walkthrough, put its URL in WALKTHROUGH_URL.txt, submit to Google Drive; optionally narrow the Vercel GitHub app to the docflow repo only.

## Next actions
- Live: https://docflow-sandy-beta.vercel.app (Vercel Hobby, GitHub Kartavya1905/docflow main auto-deploys). Supabase project ref oyzecesaqeskvriaqxua (us-east-2, free; pauses after ~7 days idle). Smoke: `npm run smoke -- <url>`.
- Local run: `npm run db:start`, `npm run seed`, `npm run dev` (port 3400). `npm run typecheck` runs `next typegen` first.
