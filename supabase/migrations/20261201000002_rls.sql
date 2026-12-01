-- DocFlow row-level security: the database enforces the same rules as the API.

alter table public.profiles enable row level security;
alter table public.documents enable row level security;
alter table public.document_shares enable row level security;

-- Anonymous clients get nothing.
revoke all on public.profiles, public.documents, public.document_shares from anon;

-- 1. Helpers (security definer avoids documents <-> shares policy recursion).
create function public.is_document_owner(doc uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.documents d where d.id = doc and d.owner_id = (select auth.uid()));
$$;

-- Looks only at shares, so document policies can test owner_id on the row itself
-- (a helper reading `documents` would not see a row during INSERT ... RETURNING).
create function public.is_shared_with_me(doc uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.document_shares s where s.document_id = doc and s.user_id = (select auth.uid()));
$$;

revoke execute on function public.is_document_owner(uuid), public.is_shared_with_me(uuid) from public, anon;
grant execute on function public.is_document_owner(uuid), public.is_shared_with_me(uuid) to authenticated;

-- 2. Documents: owner or shared user may read and edit; only owner may create (as self) or delete.
create policy documents_select on public.documents for select to authenticated
  using (owner_id = (select auth.uid()) or public.is_shared_with_me(id));
create policy documents_insert on public.documents for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy documents_update on public.documents for update to authenticated
  using (owner_id = (select auth.uid()) or public.is_shared_with_me(id))
  with check (owner_id = (select auth.uid()) or public.is_shared_with_me(id));
create policy documents_delete on public.documents for delete to authenticated
  using (owner_id = (select auth.uid()));

-- 3. Shares: visible to the owner and the grantee; only the owner manages them.
create policy shares_select on public.document_shares for select to authenticated
  using (user_id = (select auth.uid()) or public.is_document_owner(document_id));
create policy shares_insert on public.document_shares for insert to authenticated
  with check (public.is_document_owner(document_id));
create policy shares_delete on public.document_shares for delete to authenticated
  using (public.is_document_owner(document_id));

-- 4. Profiles: self, owners of documents I can access, and users I share with.
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or exists (select 1 from public.documents d where d.owner_id = profiles.id)
    or exists (select 1 from public.document_shares s
               where s.user_id = profiles.id and public.is_document_owner(s.document_id))
  );

-- 5. Exact-email lookup for sharing, without exposing the user directory.
create function public.find_profile_by_email(p_email text)
returns table (id uuid, email text, display_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.email, p.display_name from public.profiles p
  where (select auth.uid()) is not null and p.email = lower(btrim(p_email))
  limit 1;
$$;
revoke execute on function public.find_profile_by_email(text) from public, anon;
grant execute on function public.find_profile_by_email(text) to authenticated;
