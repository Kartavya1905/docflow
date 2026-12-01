-- Explicit table privileges for the API roles. Newer hosted Supabase projects do not
-- auto-grant them on new tables (the local CLI stack does), so grant exactly what is needed.
-- RLS policies still decide which rows each role can touch.

grant usage on schema public to authenticated, service_role;

-- Signed-in users: read profiles; full CRUD on documents and shares (filtered by RLS).
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.documents to authenticated;
grant select, insert, delete on public.document_shares to authenticated;

-- Service role: used only by the seed script.
grant select, insert, update, delete on public.profiles, public.documents, public.document_shares to service_role;
