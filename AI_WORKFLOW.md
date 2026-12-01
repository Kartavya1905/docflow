# AI development workflow

This is a factual log of how AI was used to build DocFlow. It records only events that happened in this project.

## Tools

- **ChatGPT**, before implementation: initial product planning, architecture recommendations, scope prioritization, and preparing the prompt (the assignment brief and constraints) given to Claude Code.
- **Claude Code** (model: Claude Opus 5.5) in the Claude desktop app, with shell, file editing and a built-in browser for verification.
- No paid APIs, AI features inside the product, or paid editor extensions.

## How the work was run

1. **Planning first.** The human used ChatGPT to shape the product plan, architecture direction and scope priorities, and to prepare the prompt for Claude Code. From that prompt, Claude Code proposed the detailed milestone plan, directory layout and tradeoffs before writing code. The human approved it.
2. **One milestone at a time.** The human approved the start of each milestone (M1 → M6) after reviewing a short report: tasks, files, verification, blockers. At the human's request, Milestone 2's code was drafted while the local Supabase images downloaded, but it was verified and reported only after Milestone 1.
3. **Context recovery.** `PROJECT_STATUS.md` holds decisions, conventions and next actions, so no work depended on re-reading the whole conversation.
4. **Verification before reporting.** Every milestone report was backed by commands actually run (lint, typecheck, tests, build) and browser checks against the local stack.

Timeline: the project was scaffolded at 14:38 local time on 2026-12-01 (first git commit). Milestones 1–5 were built and verified the same afternoon.

## What the AI generated

Claude Code generated:

- All source code, SQL migrations (schema, constraints, triggers, RLS policies, RPC), seed and setup scripts, tests, and these documents.
- **Verification.** The AI drove the app in a browser as all three demo users. It used real clicks and typing for UI flows, and `fetch` calls from the signed-in page for API checks such as 401/403/404/409, forced failures and conflicts.

## AI output that was changed or rejected after verification

| What was generated | Problem found (and how) | Change made |
|---|---|---|
| Scaffold default `cacheComponents: true` | Would force every cookie-reading page into Suspense boundaries; not useful for a per-user dynamic app (reading the Next 16 docs) | Disabled; documented in `next.config.ts` |
| `npm i -D vitest` | Peer conflict with `@types/node@20` (npm ERESOLVE) | Upgraded `@types/node` to 24 instead of using `--legacy-peer-deps` |
| First RLS policies using a `has_document_access()` helper that read `documents` | Creating a document returned **403** in the browser test: the helper can't see the row being inserted during `INSERT … RETURNING` | Policies now test `owner_id` directly and use `is_shared_with_me()`; migration edited before any deployment and the DB reset |
| `typecheck` script = `tsc --noEmit` | `PageProps` / `RouteContext` not found: Next 16 generates them | Script now runs `next typegen` first |
| jsonb casts `as Json` | Type error: insert type requires non-null JSON | Cast to `NonNullable<Json>` at the DB boundary |
| Login helper named `useDemo` | Would trip the React hooks lint rule (not a hook) | Renamed `fillDemo` |
| Unused destructured variable in the list mapper | ESLint warning | Rewritten as a simple loop |
| Editor CSS | Headings and bullets unstyled in the browser; the dev server was serving a stale stylesheet | Restarted the server and cleared `.next/dev`; noted in `PROJECT_STATUS.md` |
| Pill-shaped toolbar | Wrapped awkwardly on a 375 px viewport (mobile screenshot) | Rounded rectangle on mobile, pill on desktop |
| Share dialog | Initial focus went to "Close" instead of the email field (focus check) | `autoFocus` on the email input |
| Toolbar buttons | In the production E2E run, fast clicks moved focus out of the editor, so typed text and a list toggle landed in the wrong place | Buttons `preventDefault` on mousedown so the editor keeps focus and selection; same sequence re-run and correct |
| Dashboard links prefetching document pages | Once, a reopened doc showed an old tab title (not reproducible) | `prefetch={false}` on document links so reopening always loads fresh data |
| Hosted setup script using `supabase db push --db-url` | The installed CLI (v3) has no `--db-url`; `--help` shows `--remote=<url>` | Switched to `--remote=<url>` and call the CLI's JS entry directly |

## Deployment (Milestone 6)

| Step | What happened |
|---|---|
| Git history | The scaffold's initial commit carried the author's personal email. The AI rewrote that local, unpushed commit to the GitHub noreply address before the first push. |
| Repo | Pushed to the empty public repo `Kartavya1905/docflow`, after the human confirmed it was meant for this build. |
| Hosted schema | The human created the Supabase project. The AI applied the migrations through the Supabase SQL editor in the human's browser and recorded them in `supabase_migrations.schema_migrations`. No database password was needed. A verification query confirmed 3 tables, 8 policies, 3 triggers and RLS on. |
| Hosted seed failure | The first seed failed with `permission denied for table profiles`. New hosted projects don't auto-grant table privileges to API roles; the local CLI stack does, so 45 local tests had not caught it. The AI added migration `20261201000003_grants.sql` with least-privilege grants, applied it locally (tests still 45/45) and on the hosted database, then re-seeded (idempotent). |
| Hosted RLS test | The 9 RLS integration tests were run against the hosted database: 9/9 passed. |
| Sign-ups | The AI turned off "Allow new users to sign up" in Supabase Auth. Verified: `signUp` via the API now returns "Signups not allowed for this instance". |
| Credentials | The human pasted the Supabase keys into the git-ignored `.env.hosted.local` and the publishable key into Vercel. The human also did the GitHub authorizations (Vercel login connection, Vercel GitHub app install) and Vercel's email verification code. The AI did not enter API keys, passwords or codes into web forms. |
| Vercel | Imported with the preset changed from "Other" to Next.js and only the two public env vars. Deployed to production in 45 s. |
| Live verification | New script `scripts/smoke-live.mjs` signs in the demo users through `@supabase/ssr` and runs the full flow against the live URL. 26/26 checks passed, covering: signed-out redirect and 401; create, versioned save, stale 409, reopen and rename; TXT import with HTML kept as text, and a non-TXT 415; share, duplicate 409, self 400 and unknown 404; Bob edits but gets 403 on rename and sharing; Alice sees Bob's edit; Carol gets 404 on API and page; cleanup. The live login page was also checked visually while signed out. |

## Suggestions not taken

- The Supabase CLI suggested switching to its experimental local stack. This was not adopted; the stable default stack was used.
- No UI component library or typography plugin was added. A native `<dialog>` and hand-written CSS kept dependencies minimal.

## Verification evidence

| Check | Result |
|---|---|
| `npm run lint` | No errors |
| `npm run typecheck` | No errors |
| `npm test` | 4 files, 45 tests passed (36 unit + 9 RLS integration against local Supabase) |
| `npm run build` | Succeeded (Next.js 16.4.6) |
| Manual end-to-end on the production build | Alice create → format → rename → Ctrl+S → reopen → import → share with Bob; Bob sees it in "Shared with me" and edits; Alice sees Bob's edit |

Earlier milestones also checked 401/403/404/409 responses, forced save failure with restore, stale-save conflict, and every import rejection case. Each run's results are in the milestone reports.

### Testing-environment caveat

The AI's browser pane was sometimes hidden. In a hidden pane, `requestAnimationFrame` stalls, which delayed React's Suspense reveal and Tiptap's refocus until a screenshot forced a repaint. This explained one apparent "import button does nothing" result; it was confirmed by inspecting the DOM and is not an app bug.

## Human involvement

- The human set the requirements and constraints (zero cost, timebox, stack), with planning help from ChatGPT as described above.
- They approved the plan and each milestone, and chose to draft M2 in parallel with the database download.
- For deployment they used their own accounts and did every authorization step themselves: creating the Supabase project, pasting keys, the GitHub ↔ Vercel connections and the email verification. They also confirmed which GitHub repo to use.
- They recorded the walkthrough video.

### Human code review

The author reviewed all of the source code line by line after it was generated. The review covered:

- **Authorization:** the route-handler checks in `src/lib/authz.ts` and the API routes, and the RLS policies, helpers and triggers in `supabase/migrations`.
- **Saving:** version-based saves and conflict handling in `src/components/editor/use-document-save.ts` and the document `PATCH` route.
- **Import:** TXT validation in `src/lib/import.ts` and `src/app/api/import/route.ts`.
- **Tests:** the authorization unit tests and RLS integration tests in `tests/`.

The author found that the code worked as intended and made no changes as a result of the review.
