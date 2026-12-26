-- Clients are suggested while someone writes, like gear and software, so that
-- one client is written one way.
--
-- Nobody hears about a client that visitors can't see yet: names come only from
-- posts that are up, on pages that are up.

-- Reviewers can stop suggesting a client too.
alter table public.unsuggested
  drop constraint unsuggested_kind_check,
  add constraint unsuggested_kind_check check (kind in ('gear', 'software', 'client'));

-- As before, with clients.
create or replace function private.common_kit() returns table (kind text, name text)
language sql stable security definer set search_path = '' as $$
  with used as (
    select 'gear' as kind, unnest(gear) as name from public.posts where status = 'published' and hidden is null
    union all
    select 'software', unnest(software) from public.posts where status = 'published' and hidden is null
    union all
    select 'client', p.client from public.posts p
    where p.status = 'published' and p.hidden is null and p.client is not null
      and exists (select from public.profiles a where a.id = p.author and a.status = 'approved')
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

-- As before, also for clients.
create or replace function private.suggest_names(in_kind text, in_names text[], yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  done text[];
begin
  perform private.must_review();
  if yes then
    with gone as (
      delete from public.unsuggested where kind = in_kind and name in (select lower(n) from unnest(in_names) n) returning name
    ) select array_agg(name order by name) into done from gone;
  elsif in_kind in ('gear', 'software', 'client') then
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
