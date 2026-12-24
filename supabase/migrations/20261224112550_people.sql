-- People, their pages and who may do what.
--
-- Two tables hold a person. `profiles` has only what visitors may see one day.
-- `members` has what stays inside the house: the role, the language and the
-- words of whoever checked the page. Nothing here can rank people, and there is
-- no column for a position.
--
-- Nobody writes to a role, a batch or a status directly. That goes through the
-- functions at the end, and each of them checks who is asking.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- ---------- Tables ----------

create table public.disciplines (
  id text primary key check (id ~ '^[a-z]+(-[a-z]+)*$'),
  name_en text not null,
  name_id text not null,
  created_at timestamptz not null default now()
);

insert into public.disciplines (id, name_en, name_id) values
  ('photography', 'Photography', 'Fotografi'),
  ('video', 'Video', 'Video'),
  ('graphic-design', 'Graphic design', 'Desain grafis'),
  ('motion-graphics', 'Motion graphics', 'Motion graphics'),
  ('sound', 'Sound', 'Suara'),
  ('other', 'Other', 'Lainnya');

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  -- The address of their page: /people/<username>. Fixed once the page is approved.
  username text unique
    check (username ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(username) between 3 and 30),
  name text check (length(name) between 1 and 60),
  -- Written by the person, in their own language. Never translated.
  intro text check (length(intro) between 1 and 160),
  intro_lang text not null default 'id' check (intro_lang in ('id', 'en')),
  disciplines text[] not null default '{}'
    check (cardinality(disciplines) <= 6 and array_position(disciplines, null) is null),
  -- The folder with the two finished pictures. The photo itself is never stored.
  portrait uuid,
  -- '7' is shown as "Batch 07" and 'home' as "Orang Rumah". It never sorts or groups people.
  -- Another value, such as one for people who left, only needs a change to this rule.
  batch text check (batch ~ '^[1-9][0-9]{0,2}$' or batch = 'home'),
  status text not null default 'draft'
    check (status in ('draft', 'waiting', 'returned', 'approved', 'offline')),
  updated_at timestamptz not null default now(),
  constraint complete check (
    status in ('draft', 'returned')
    or (username is not null and name is not null and intro is not null
        and portrait is not null and cardinality(disciplines) > 0)
  ),
  constraint belongs check (status not in ('approved', 'offline') or batch is not null)
);

create table public.members (
  id uuid primary key references public.profiles on delete cascade,
  role text not null default 'contributor' check (role in ('contributor', 'reviewer', 'admin')),
  lang text not null default 'en' check (lang in ('id', 'en')),
  -- What the person should change, from whoever sent the page back.
  note text check (length(note) between 1 and 500),
  sent_at timestamptz,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

-- What was decided, and by whom. Lines are only ever added.
create table public.events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid references auth.users on delete set null,
  person uuid references auth.users on delete set null,
  what text not null check (what in ('sent', 'approved', 'returned', 'batch', 'offline', 'online', 'role')),
  detail text
);
create index events_person on public.events (person);
create index events_actor on public.events (actor);

-- One row. While `people_open` is off, visitors can't read anyone, approved or not.
create table public.settings (
  id boolean primary key default true check (id),
  people_open boolean not null default false
);
insert into public.settings default values;

-- ---------- Questions the rules ask ----------

create function private.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.members where id = (select auth.uid())
$$;

create function private.is_reviewer() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() in ('reviewer', 'admin'), false)
$$;

create function private.people_open() returns boolean
language sql stable security definer set search_path = '' as $$
  select people_open from public.settings
$$;

create function private.portrait_files(person uuid, folder uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects
  where bucket_id = 'portraits'
    and name in (person || '/' || folder || '/photo', person || '/' || folder || '/relief')
$$;

create function private.my_files() returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects
  where bucket_id = 'portraits' and name like (select auth.uid()) || '/%'
$$;

-- ---------- What happens by itself ----------

-- Everyone who signs in for the first time gets an empty page of their own.
create function private.welcome() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name) values (
    new.id,
    nullif(left(btrim(regexp_replace(
      coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), '\s+', ' ', 'g'
    )), 60), '')
  );
  insert into public.members (id) values (new.id);
  return new;
end $$;

create trigger welcome after insert on auth.users
  for each row execute function private.welcome();

create function private.check_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.name := nullif(btrim(regexp_replace(new.name, '\s+', ' ', 'g')), '');
  new.intro := nullif(btrim(regexp_replace(new.intro, '\s+', ' ', 'g')), '');
  new.updated_at := now();
  if new.username is distinct from old.username and old.status in ('approved', 'offline') then
    raise exception 'username_fixed';
  end if;
  if exists (
    select from unnest(new.disciplines) d group by d
    having count(*) > 1 or not exists (select from public.disciplines where id = d)
  ) then
    raise exception 'unknown_discipline';
  end if;
  if new.portrait is distinct from old.portrait and new.portrait is not null
    and private.portrait_files(new.id, new.portrait) <> 2 then
    raise exception 'portrait_missing';
  end if;
  return new;
end $$;

create trigger check_profile before update on public.profiles
  for each row execute function private.check_profile();

-- ---------- Who can read and write what ----------

alter table public.disciplines enable row level security;
alter table public.profiles enable row level security;
alter table public.members enable row level security;
alter table public.events enable row level security;
alter table public.settings enable row level security;

revoke all on public.disciplines, public.profiles, public.members, public.events, public.settings
  from anon, authenticated;
grant select on public.disciplines, public.profiles, public.settings to anon, authenticated;
grant select on public.members, public.events to authenticated;
-- Only these columns, so nobody can approve themselves or choose their own role.
grant update (username, name, intro, intro_lang, disciplines, portrait) on public.profiles to authenticated;
grant update (lang) on public.members to authenticated;

create policy "Everyone reads the disciplines" on public.disciplines
  for select to anon, authenticated using (true);
create policy "Everyone reads the settings" on public.settings
  for select to anon, authenticated using (true);

create policy "Visitors read approved people" on public.profiles
  for select to anon using (status = 'approved' and (select private.people_open()));
create policy "Members read approved people and themselves" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or (select private.is_reviewer())
    or (status = 'approved' and (select private.people_open()))
  );
create policy "People edit their own page" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "People read their own membership, reviewers read everyone's" on public.members
  for select to authenticated using (id = (select auth.uid()) or (select private.is_reviewer()));
create policy "People choose their own language" on public.members
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Reviewers read what was decided" on public.events
  for select to authenticated using ((select private.is_reviewer()));

-- ---------- Portraits ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portraits', 'portraits', false, 204800, array['image/webp', 'image/jpeg']);

-- Files are called <person>/<portrait>/photo and <person>/<portrait>/relief.
create policy "Portraits are seen by whoever may see the person" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'portraits' and (
      (storage.foldername(objects.name))[1] = (select auth.uid())::text
      or exists (
        select from public.profiles p
        where p.id::text = (storage.foldername(objects.name))[1] and p.portrait::text = (storage.foldername(objects.name))[2]
      )
    )
  );
create policy "People add their own portrait" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'portraits'
    and name ~ ('^' || (select auth.uid()) || '/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/(photo|relief)$')
    and private.my_files() < 20
  );
-- The portrait on a page stays there until another one takes its place, or until the whole account goes.
create policy "People clear away their old portraits" on storage.objects
  for delete to authenticated using (
    bucket_id = 'portraits'
    and (storage.foldername(objects.name))[1] = (select auth.uid())::text
    and (
      (select private.is_reviewer())
      or not exists (
        select from public.profiles p
        where p.id = (select auth.uid()) and p.portrait::text = (storage.foldername(objects.name))[2]
      )
    )
  );

-- ---------- What people can ask for ----------

create function private.note_down(person uuid, what text, detail text default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.events (actor, person, what, detail) values ((select auth.uid()), person, what, detail)
$$;

-- "My page is ready, please have a look."
create function private.send_page() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set status = 'waiting'
    where id = (select auth.uid()) and status in ('draft', 'returned');
  if not found then raise exception 'not_now'; end if;
  update public.members set sent_at = now() where id = (select auth.uid());
  perform private.note_down((select auth.uid()), 'sent');
end $$;

create function private.must_review() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_reviewer() then raise exception 'not_allowed' using errcode = '42501'; end if;
end $$;

-- Welcomes someone, with the batch they belong to.
create function private.approve_page(person uuid, in_batch text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.must_review();
  -- An admin may approve their own page, because someone has to be first.
  if person = (select auth.uid()) and private.my_role() <> 'admin' then
    raise exception 'not_yourself' using errcode = '42501';
  end if;
  update public.profiles set status = 'approved', batch = in_batch where id = person and status = 'waiting';
  if not found then raise exception 'not_now'; end if;
  update public.members set note = null, decided_at = now() where id = person;
  perform private.note_down(person, 'approved', in_batch);
end $$;

-- Sends a page back with a few words on what to change.
create function private.return_page(person uuid, words text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.must_review();
  if nullif(btrim(words), '') is null then raise exception 'note_missing'; end if;
  update public.profiles set status = 'returned' where id = person and status = 'waiting';
  if not found then raise exception 'not_now'; end if;
  update public.members set note = btrim(words), decided_at = now() where id = person;
  perform private.note_down(person, 'returned', btrim(words));
end $$;

create function private.set_batch(person uuid, in_batch text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.must_review();
  update public.profiles set batch = in_batch where id = person and status in ('approved', 'offline');
  if not found then raise exception 'not_now'; end if;
  perform private.note_down(person, 'batch', in_batch);
end $$;

-- Takes an approved page off the site, or puts it back. Works on one's own page too, for reviewers and admins.
create function private.set_offline(person uuid, away boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.must_review();
  update public.profiles set status = case when away then 'offline' else 'approved' end
    where id = person and status = case when away then 'approved' else 'offline' end;
  if not found then raise exception 'not_now'; end if;
  perform private.note_down(person, case when away then 'offline' else 'online' end);
end $$;

-- Nobody changes their own role, so there is always at least one admin left.
create function private.set_role(person uuid, new_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  before text;
begin
  perform private.must_review();
  if person = (select auth.uid()) then raise exception 'not_yourself' using errcode = '42501'; end if;
  -- Two admins changing each other at the same moment must not leave the house without one.
  perform from public.members where role = 'admin' order by id for update;
  -- Asked again, because the answer may have changed while waiting.
  perform private.must_review();
  select role into before from public.members where id = person for update;
  if before is null then raise exception 'not_now'; end if;
  if private.my_role() <> 'admin' and 'admin' in (before, new_role) then
    raise exception 'admins_only' using errcode = '42501';
  end if;
  update public.members set role = new_role where id = person;
  perform private.note_down(person, 'role', new_role);
end $$;

-- Reviewers and admins can delete their own account. The site removes their portraits first.
create function private.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.must_review();
  perform from public.members where role = 'admin' order by id for update;
  if private.my_role() = 'admin' and (select count(*) from public.members where role = 'admin') < 2 then
    raise exception 'last_admin';
  end if;
  if private.my_files() > 0 then raise exception 'portraits_first'; end if;
  delete from auth.users where id = (select auth.uid());
end $$;

-- The website may only call these. They run as the person who asks, and hand over to the functions above.
create function public.send_page() returns void language sql set search_path = ''
  as $$ select private.send_page() $$;
create function public.approve_page(person uuid, in_batch text) returns void language sql set search_path = ''
  as $$ select private.approve_page(person, in_batch) $$;
create function public.return_page(person uuid, words text) returns void language sql set search_path = ''
  as $$ select private.return_page(person, words) $$;
create function public.set_batch(person uuid, in_batch text) returns void language sql set search_path = ''
  as $$ select private.set_batch(person, in_batch) $$;
create function public.set_offline(person uuid, away boolean) returns void language sql set search_path = ''
  as $$ select private.set_offline(person, away) $$;
create function public.set_role(person uuid, new_role text) returns void language sql set search_path = ''
  as $$ select private.set_role(person, new_role) $$;
create function public.delete_account() returns void language sql set search_path = ''
  as $$ select private.delete_account() $$;

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function private.people_open() to anon, authenticated;
grant execute on function
  private.is_reviewer(), private.my_files(),
  private.send_page(), private.approve_page(uuid, text), private.return_page(uuid, text),
  private.set_batch(uuid, text), private.set_offline(uuid, boolean), private.set_role(uuid, text),
  private.delete_account(),
  public.send_page(), public.approve_page(uuid, text), public.return_page(uuid, text),
  public.set_batch(uuid, text), public.set_offline(uuid, boolean), public.set_role(uuid, text),
  public.delete_account()
  to authenticated;
