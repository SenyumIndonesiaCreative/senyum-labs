-- Tidy lists: reviewers and admins look after the disciplines, and after how
-- gear, software and clients are written.
--
-- Nothing here reads or changes a caption, and nothing counts posts per person.
-- Nobody writes into these tables. The functions at the end do it, and each of
-- them checks who is asking and leaves a line in `tidied`.

-- ---------- Disciplines ----------

alter table public.disciplines
  -- For the small cards, where the whole name doesn't fit. Without one, the name is used.
  add column short_en text,
  add column short_id text,
  -- When this is off, nobody can choose it any more. Pages and posts that have it keep it.
  add column offered boolean not null default true,
  -- The order in which they are offered. It says nothing about people.
  add column place int not null default 0,
  drop constraint disciplines_id_check,
  -- With numbers now, for something like "3D".
  add constraint disciplines_id_check check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

update public.disciplines d set place = v.place, short_en = v.short_en, short_id = v.short_id
from (values
  ('photography', 1, 'Photo', 'Foto'),
  ('video', 2, 'Video', 'Video'),
  ('photo-editing', 3, 'Photo edit', 'Edit foto'),
  ('video-editing', 4, 'Video edit', 'Edit video'),
  ('graphic-design', 5, 'Design', 'Desain'),
  ('motion-graphics', 6, 'Motion', 'Motion'),
  ('digital-imaging', 7, 'Imaging', 'Imaging'),
  ('lighting', 8, null, null),
  ('aerial', 9, null, null),
  ('copywriting', 10, null, null),
  ('branding', 11, null, null),
  ('creative-direction', 12, 'Direction', 'Direction'),
  ('sound', 13, null, null),
  ('other', 1000, null, null)
) as v (id, place, short_en, short_id)
where d.id = v.id;

-- ---------- Names, and what was done ----------

-- Gear and software that people can still write, but that nobody is offered. In small letters.
create table public.unsuggested (
  kind text not null check (kind in ('gear', 'software')),
  name text not null check (name = lower(name)),
  primary key (kind, name)
);

-- What was tidied, and by whom. Lines are only ever added.
create table public.tidied (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid references auth.users on delete set null,
  kind text not null check (kind in ('discipline', 'gear', 'software', 'client')),
  what text not null
    check (what in ('added', 'renamed', 'stopped', 'offered', 'joined', 'not suggested', 'suggested')),
  -- For a discipline, the English name and then the Indonesian one. For the others, the spellings.
  before text[] not null default '{}',
  after text[] not null default '{}'
);
create index tidied_actor on public.tidied (actor);

alter table public.unsuggested enable row level security;
alter table public.tidied enable row level security;
revoke all on public.unsuggested, public.tidied from anon, authenticated;
grant select on public.tidied to authenticated;
create policy "Reviewers read what was tidied" on public.tidied
  for select to authenticated using ((select private.is_reviewer()));

-- Visitors see the names, so the website has to be built again.
create function private.notice_discipline() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (old.name_en, old.name_id, old.short_en, old.short_id)
      is distinct from (new.name_en, new.name_id, new.short_en, new.short_id) then
    perform private.site_changed();
  end if;
  return null;
end $$;
create trigger notice_discipline after update on public.disciplines
  for each row execute function private.notice_discipline();

-- ---------- Only what is offered can be chosen ----------

-- Whoever already has a discipline keeps it, also when it isn't offered any more.
create function private.must_be_offered(chosen text[], had text[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select from unnest(chosen) d where not exists (select from public.disciplines where id = d)) then
    raise exception 'unknown_discipline';
  end if;
  if exists (
    select from public.disciplines where id = any (chosen) and id <> all (coalesce(had, '{}')) and not offered
  ) then
    raise exception 'not_offered';
  end if;
end $$;

create or replace function private.check_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.name := nullif(btrim(regexp_replace(new.name, '\s+', ' ', 'g')), '');
  new.intro := nullif(btrim(regexp_replace(new.intro, '\s+', ' ', 'g')), '');
  new.updated_at := now();
  if new.username is distinct from old.username and old.status in ('approved', 'offline') then
    raise exception 'username_fixed';
  end if;
  if exists (select from unnest(new.disciplines) d group by d having count(*) > 1) then
    raise exception 'unknown_discipline';
  end if;
  perform private.must_be_offered(new.disciplines, old.disciplines);
  if new.portrait is distinct from old.portrait and new.portrait is not null
    and private.portrait_files(new.id, new.portrait) <> 2 then
    raise exception 'portrait_missing';
  end if;
  return new;
end $$;

create or replace function private.save_post(
  which uuid, in_disciplines text[], in_caption text, in_lang text, in_client text,
  in_gear text[], in_software text[], in_files jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  it public.posts;
begin
  if me is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if which is null then
    if (select count(*) from public.posts where author = me) >= 500 then raise exception 'too_many'; end if;
    insert into public.posts (author) values (me) returning * into it;
  else
    it := private.my_post(which);
  end if;
  in_disciplines := private.tidy_list(in_disciplines);
  perform private.must_be_offered(in_disciplines, it.disciplines);
  in_gear := private.tidy_list(in_gear);
  in_software := private.tidy_list(in_software);
  if exists (select from unnest(in_gear || in_software) w where length(w) > 60) then raise exception 'too_long'; end if;
  if jsonb_array_length(coalesce(in_files, '[]')) > 10 then raise exception 'too_many_files'; end if;

  update public.posts set
    disciplines = in_disciplines, caption = private.tidy(in_caption), lang = in_lang, client = private.tidy(in_client),
    gear = in_gear, software = in_software, changed_at = now()
    where id = it.id;
  delete from public.post_files where post = it.id;
  insert into public.post_files (post, place, file, original_url)
    select it.id, (at - 1)::int, f ->> 'id', f ->> 'url'
    from jsonb_array_elements(coalesce(in_files, '[]')) with ordinality as l (f, at);
  if it.status = 'published' then perform private.must_be_ready(it.id); end if;
  return it.id;
end $$;

-- As before, without the names that nobody should be offered.
create or replace function private.common_kit() returns table (kind text, name text)
language sql stable security definer set search_path = '' as $$
  with used as (
    select 'gear' as kind, unnest(gear) as name from public.posts where status = 'published' and hidden is null
    union all
    select 'software', unnest(software) from public.posts where status = 'published' and hidden is null
  ), counted as (
    -- "lightroom" and "Lightroom" are one thing, written the way most people write it.
    select kind, mode() within group (order by used.name) as name, count(*) as times from used
    where not exists (select from public.unsuggested u where u.kind = used.kind and u.name = lower(used.name))
    group by kind, lower(used.name)
  ), first as (
    select *, row_number() over (partition by kind order by times desc, counted.name) as turn from counted
  )
  select kind, first.name from first where turn <= 100 order by kind, turn
$$;

-- ---------- What reviewers and admins can ask for ----------

create function private.note_tidied(kind text, what text, before text[], after text[]) returns void
language sql security definer set search_path = '' as $$
  insert into public.tidied (actor, kind, what, before, after)
  values ((select auth.uid()), kind, what, coalesce(before, '{}'), coalesce(after, '{}'))
$$;

-- Both names are needed, they have to fit, and nothing else may be called the same.
create function private.check_names(which text, in_en text, in_id text, in_short_en text, in_short_id text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if in_en is null or in_id is null then raise exception 'name_missing'; end if;
  if greatest(length(in_en), length(in_id)) > 40 or greatest(length(in_short_en), length(in_short_id)) > 14 then
    raise exception 'too_long';
  end if;
  if exists (
    select from public.disciplines where id is distinct from which
      and (lower(name_en) = lower(in_en) or lower(name_id) = lower(in_id))
  ) then
    raise exception 'name_taken';
  end if;
end $$;

create function private.add_discipline(in_en text, in_id text, in_short_en text, in_short_id text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  base text;
  try text;
  n int := 1;
begin
  perform private.must_review();
  in_en := private.tidy(in_en);
  in_id := private.tidy(in_id);
  in_short_en := private.tidy(in_short_en);
  in_short_id := private.tidy(in_short_id);
  -- One at a time, so that two people can't add the same one.
  lock table public.disciplines in share row exclusive mode;
  perform private.check_names(null, in_en, in_id, in_short_en, in_short_id);
  base := coalesce(nullif(btrim(regexp_replace(lower(in_en), '[^a-z0-9]+', '-', 'g'), '-'), ''), 'discipline');
  try := base;
  while exists (select from public.disciplines where id = try) loop
    n := n + 1;
    try := base || '-' || n;
  end loop;
  -- After the others, but before "Other".
  insert into public.disciplines (id, name_en, name_id, short_en, short_id, place)
    select try, in_en, in_id, in_short_en, in_short_id, coalesce(max(place), 0) + 1
    from public.disciplines where id <> 'other';
  perform private.note_tidied('discipline', 'added', null, array[in_en, in_id]);
  return try;
end $$;

create function private.rename_discipline(which text, in_en text, in_id text, in_short_en text, in_short_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  old public.disciplines;
begin
  perform private.must_review();
  in_en := private.tidy(in_en);
  in_id := private.tidy(in_id);
  in_short_en := private.tidy(in_short_en);
  in_short_id := private.tidy(in_short_id);
  lock table public.disciplines in share row exclusive mode;
  select * into old from public.disciplines where id = which;
  if old.id is null or (old.name_en, old.name_id, old.short_en, old.short_id)
      is not distinct from (in_en, in_id, in_short_en, in_short_id) then
    raise exception 'not_now';
  end if;
  perform private.check_names(which, in_en, in_id, in_short_en, in_short_id);
  update public.disciplines set name_en = in_en, name_id = in_id, short_en = in_short_en, short_id = in_short_id
    where id = which;
  perform private.note_tidied('discipline', 'renamed', array[old.name_en, old.name_id], array[in_en, in_id]);
end $$;

create function private.offer_discipline(which text, yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  it public.disciplines;
begin
  perform private.must_review();
  lock table public.disciplines in share row exclusive mode;
  -- Without any, nobody could finish their page.
  if not yes and not exists (select from public.disciplines where offered and id <> which) then
    raise exception 'last_one';
  end if;
  update public.disciplines set offered = yes where id = which and offered <> yes returning * into it;
  if it.id is null then raise exception 'not_now'; end if;
  perform private.note_tidied('discipline', case when yes then 'offered' else 'stopped' end, array[it.name_en, it.name_id], null);
end $$;

-- What one post says about this. A client is one name, the others are lists.
create function private.names_of(it public.posts, in_kind text) returns text[]
language sql immutable set search_path = '' as $$
  select case in_kind
    when 'gear' then it.gear
    when 'software' then it.software
    when 'client' then array_remove(array[it.client], null)
    else '{}' end
$$;

-- Every spelling, and the posts that use it. Only posts that are published, because a draft is nobody else's business.
create function private.names_in_use(in_kind text) returns table (name text, suggested boolean, posts uuid[])
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.must_review();
  return query
    select n, not exists (select from public.unsuggested u where u.kind = in_kind and u.name = lower(n)), array_agg(p.id order by p.id)
    from public.posts p cross join lateral unnest(private.names_of(p, in_kind)) n
    where p.status = 'published'
    group by n order by lower(n), n;
end $$;

-- Writes one name the same way in everyone's posts. Drafts follow along, so the old spelling doesn't come back with them.
create function private.join_names(in_kind text, in_names text[], into_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.must_review();
  into_name := private.tidy(into_name);
  if into_name is null then raise exception 'name_missing'; end if;
  if length(into_name) > (case when in_kind = 'client' then 80 else 60 end) then raise exception 'too_long'; end if;
  in_names := array_remove(in_names, into_name);
  if not exists (
    select from public.posts p where p.status = 'published' and private.names_of(p, in_kind) && in_names
  ) then
    raise exception 'not_now';
  end if;
  if in_kind = 'client' then
    update public.posts set client = into_name, changed_at = now() where client = any (in_names);
  else
    update public.posts p set
      gear = case when in_kind = 'gear' then fixed.list else p.gear end,
      software = case when in_kind = 'software' then fixed.list else p.software end,
      changed_at = now()
    from (
      select o.id, private.tidy_list(array_agg(case when n = any (in_names) then into_name else n end order by at)) as list
      from public.posts o cross join lateral unnest(private.names_of(o, in_kind)) with ordinality as l (n, at)
      where private.names_of(o, in_kind) && in_names
      group by o.id
    ) as fixed
    where p.id = fixed.id;
  end if;
  perform private.note_tidied(in_kind, 'joined', in_names, array[into_name]);
end $$;

-- Whether people are offered these names while they write. They can always write them.
create function private.suggest_names(in_kind text, in_names text[], yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  done text[];
begin
  perform private.must_review();
  if yes then
    with gone as (
      delete from public.unsuggested where kind = in_kind and name in (select lower(n) from unnest(in_names) n) returning name
    ) select array_agg(name order by name) into done from gone;
  elsif in_kind in ('gear', 'software') then
    with put as (
      insert into public.unsuggested (kind, name)
        select distinct in_kind, lower(u.name) from private.names_in_use(in_kind) u where u.name = any (in_names)
      on conflict do nothing returning name
    ) select array_agg(name order by name) into done from put;
  end if;
  if done is null then raise exception 'not_now'; end if;
  perform private.note_tidied(
    in_kind, case when yes then 'suggested' else 'not suggested' end,
    -- As they are written, not in small letters.
    (select array_agg(n order by lower(n), n) from unnest(in_names) n where lower(n) = any (done)), null
  );
end $$;

-- ---------- What the website may call ----------

create function public.add_discipline(in_en text, in_id text, in_short_en text, in_short_id text) returns text
  language sql set search_path = '' as $$ select private.add_discipline(in_en, in_id, in_short_en, in_short_id) $$;
create function public.rename_discipline(which text, in_en text, in_id text, in_short_en text, in_short_id text) returns void
  language sql set search_path = '' as $$ select private.rename_discipline(which, in_en, in_id, in_short_en, in_short_id) $$;
create function public.offer_discipline(which text, yes boolean) returns void
  language sql set search_path = '' as $$ select private.offer_discipline(which, yes) $$;
create function public.names_in_use(in_kind text) returns table (name text, suggested boolean, posts uuid[])
  language sql stable set search_path = '' as $$ select * from private.names_in_use(in_kind) $$;
create function public.join_names(in_kind text, in_names text[], into_name text) returns void
  language sql set search_path = '' as $$ select private.join_names(in_kind, in_names, into_name) $$;
create function public.suggest_names(in_kind text, in_names text[], yes boolean) returns void
  language sql set search_path = '' as $$ select private.suggest_names(in_kind, in_names, yes) $$;

revoke execute on function
  private.notice_discipline(), private.must_be_offered(text[], text[]), private.note_tidied(text, text, text[], text[]),
  private.check_names(text, text, text, text, text), private.names_of(public.posts, text),
  private.add_discipline(text, text, text, text), private.rename_discipline(text, text, text, text, text),
  private.offer_discipline(text, boolean), private.names_in_use(text), private.join_names(text, text[], text),
  private.suggest_names(text, text[], boolean),
  public.add_discipline(text, text, text, text), public.rename_discipline(text, text, text, text, text),
  public.offer_discipline(text, boolean), public.names_in_use(text), public.join_names(text, text[], text),
  public.suggest_names(text, text[], boolean)
  from public, anon, authenticated;
grant execute on function
  private.add_discipline(text, text, text, text), private.rename_discipline(text, text, text, text, text),
  private.offer_discipline(text, boolean), private.names_in_use(text), private.join_names(text, text[], text),
  private.suggest_names(text, text[], boolean),
  public.add_discipline(text, text, text, text), public.rename_discipline(text, text, text, text, text),
  public.offer_discipline(text, boolean), public.names_in_use(text), public.join_names(text, text[], text),
  public.suggest_names(text, text[], boolean)
  to authenticated;
