# Submission: DocFlow

## Deliverables

| Item | Location |
|---|---|
| Source code | This repository |
| Setup, features, credentials, limitations | [README.md](README.md) |
| Architecture, data flow, decisions | [ARCHITECTURE.md](ARCHITECTURE.md) |
| AI usage log | [AI_WORKFLOW.md](AI_WORKFLOW.md) |
| Live product URL | [LIVE_PRODUCT_URL.txt](LIVE_PRODUCT_URL.txt) |
| Walkthrough video | https://youtu.be/ofLzHYL42Xc ([WALKTHROUGH_URL.txt](WALKTHROUGH_URL.txt)) |
| Environment template | [.env.example](.env.example) |
| Database migrations | [supabase/migrations](supabase/migrations) |
| Demo data initialization | [scripts/seed.ts](scripts/seed.ts), `npm run seed` / `npm run hosted:setup` |
| Automated tests | [tests/unit](tests/unit), [tests/integration](tests/integration) |

## Working features (verified)

- Login with seeded demo accounts (Alice, Bob, Carol); signed-out redirects; logout.
- Dashboard with separate "My documents" and "Shared with me" lists (title, owner, last updated); create and reopen documents.
- **Editor:**
  - formatting: bold, italic, underline, H1–H3, bulleted and numbered lists, undo/redo, with active states;
  - owner-only rename;
  - manual save and Ctrl/Cmd+S, plus debounced autosave with saving, saved, unsaved, failed and conflict indicators.
- **Saving safety:**
  - formatting survives a refresh;
  - stale saves are rejected (409) with a "Keep mine / Load latest" choice;
  - unsaved changes survive a failed save and a reload (localStorage backup).
- **Import:**
  - `.txt` import keeps paragraphs and line breaks and takes the title from the filename;
  - wrong type, oversize, invalid UTF-8, binary and empty files are rejected with clear messages;
  - HTML in a file stays as text.
- **Sharing:**
  - owners share by email and can remove access;
  - shared users can edit content but not rename or manage sharing;
  - duplicate, self and unknown-user shares are rejected.
- **Authorization:** enforced by both the API and Postgres RLS/triggers. Unauthorized direct URLs and API calls get 404 (no access) or 403 (insufficient role).
- **Tests:** 36 unit tests and 9 RLS integration tests, all passing. Lint, typecheck and production build pass.
- **Deployed:** https://docflow-sandy-beta.vercel.app (Vercel Hobby + Supabase Free, public sign-up disabled).
  - The live smoke test (`npm run smoke`) passed 26/26 checks.
  - The RLS integration tests also passed 9/9 against the hosted database.

## Incomplete or not included

- Real-time co-editing, comments, version history, DOCX/PDF, AI assistance and email invitations are out of scope by design. Concurrent edits are handled with conflict detection.
- No read-only share role, no delete-document UI, no automated browser (Playwright) tests.
- See README "Known limitations" for the remaining caveats.

## Next steps with another 2–4 hours

1. **Live collaboration signals:** Supabase Realtime to show "updated by X, reload" and presence, cutting conflicts without CRDTs (about 1.5 h).
2. **Playwright E2E** for the create → share → edit flow in CI (about 1 h).
3. **Viewer/editor roles** on shares, plus owner-only document deletion with confirmation (about 1 h).
4. **Rate limiting** for import and share endpoints, and a CI workflow running lint, typecheck, tests and build against a Supabase service container (about 0.5–1 h).
