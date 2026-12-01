-- DocFlow schema: profiles, documents, document_shares + integrity triggers.

-- 1. Profiles mirror auth.users so documents/shares can reference users by FK.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  display_name text not null default '',
  created_at timestamptz not null default now()
);

-- 2. Documents: structured Tiptap JSON; `version` drives optimistic concurrency.
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default 'Untitled document'
    constraint documents_title_length check (char_length(btrim(title)) between 1 and 200),
  content jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb
    constraint documents_content_size check (pg_column_size(content) <= 2097152),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index documents_owner_updated_idx on public.documents (owner_id, updated_at desc);

-- 3. Shares: one row per (document, user); composite PK prevents duplicates.
create table public.document_shares (
  document_id uuid not null references public.documents (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (document_id, user_id)
);
create index document_shares_user_idx on public.document_shares (user_id);

-- 4. Create a profile whenever an auth user is created.
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    lower(new.email),
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1))
  );
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5. Document update guard: immutable identity/ownership, owner-only rename,
--    server-controlled version (bumped only on content change) and updated_at.
create function public.documents_before_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.id <> old.id or new.owner_id <> old.owner_id or new.created_at <> old.created_at then
    raise exception 'document identity and ownership are immutable' using errcode = '42501';
  end if;
  if new.title <> old.title
     and coalesce(auth.role(), '') <> 'service_role'
     and auth.uid() is distinct from old.owner_id then
    raise exception 'only the owner can rename a document' using errcode = '42501';
  end if;
  new.version := case when new.content is distinct from old.content then old.version + 1 else old.version end;
  new.updated_at := now();
  return new;
end;
$$;
create trigger documents_before_update
  before update on public.documents
  for each row execute function public.documents_before_update();

-- 6. Share guard: an owner cannot share a document with themselves.
create function public.document_shares_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.documents d where d.id = new.document_id and d.owner_id = new.user_id) then
    raise exception 'cannot share a document with its owner' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger document_shares_before_insert
  before insert on public.document_shares
  for each row execute function public.document_shares_before_insert();
