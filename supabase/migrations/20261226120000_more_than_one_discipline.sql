-- One piece of work can be several things at once: aerial, photography and photo editing.

-- ---------- Two more to choose from, and a clearer name ----------

insert into public.disciplines (id, name_en, name_id) values
  ('video-editing', 'Video editing', 'Editing video'),
  ('photo-editing', 'Photo editing', 'Editing foto');
-- Filming and editing are two things now. Whoever chose "Video" keeps it.
update public.disciplines set name_en = 'Videography', name_id = 'Videografi' where id = 'video';

-- ---------- The table ----------

alter table public.posts drop constraint complete;
-- Every post keeps the one it has, as the first of its list.
alter table public.posts
  alter column discipline type text[] using case when discipline is null then '{}' else array[discipline] end;
alter table public.posts rename column discipline to disciplines;
alter table public.posts
  alter column disciplines set default '{}',
  alter column disciplines set not null,
  add constraint disciplines_check check (array_position(disciplines, null) is null),
  add constraint complete check (
    status = 'draft'
    or (address is not null and cardinality(disciplines) > 0 and cardinality(gear) + cardinality(software) > 0)
  ),
  -- Only for a site that was built before this change. Nothing reads it any more, so a later migration can drop it.
  add column discipline text generated always as (disciplines[1]) stored;

-- ---------- The functions ----------

create or replace function private.must_be_ready(which uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
declare
  it public.posts;
begin
  select * into it from public.posts where id = which;
  if not exists (select from public.post_files where post = which) then raise exception 'files_missing'; end if;
  if exists (select from public.post_files p join public.files f on f.id = p.file where p.post = which and f.state <> 'ready') then
    raise exception 'file_closed';
  end if;
  if not (select f.pictured from public.post_files p join public.files f on f.id = p.file where p.post = which order by p.place limit 1) then
    raise exception 'picture_missing';
  end if;
  if cardinality(it.disciplines) = 0 then raise exception 'discipline_missing'; end if;
  if cardinality(it.gear) + cardinality(it.software) = 0 then raise exception 'kit_missing'; end if;
end $$;

create or replace function private.new_address(it public.posts) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  words text;
  base text;
  try text;
  n int := 1;
begin
  foreach words in array array[it.caption, it.client, it.disciplines[1]] loop
    base := btrim(regexp_replace(lower(coalesce(words, '')), '[^a-z0-9]+', '-', 'g'), '-');
    base := array_to_string((string_to_array(base, '-'))[1:5], '-');
    base := btrim(left(base, 50), '-');
    exit when length(base) >= 3;
  end loop;
  try := base;
  while exists (select from public.posts where author = it.author and address = try) loop
    n := n + 1;
    try := base || '-' || n;
  end loop;
  return try;
end $$;

-- The same as before, with a list of disciplines in the order they were chosen.
create function private.save_post(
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
  if exists (select from unnest(in_disciplines) d where not exists (select from public.disciplines where id = d)) then
    raise exception 'unknown_discipline';
  end if;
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

create function public.save_post(
  which uuid, in_disciplines text[], in_caption text, in_lang text, in_client text,
  in_gear text[], in_software text[], in_files jsonb
) returns uuid language sql set search_path = '' as $$
  select private.save_post(which, in_disciplines, in_caption, in_lang, in_client, in_gear, in_software, in_files)
$$;

-- For someone who still has the old page open. This one can go together with the column above.
create or replace function public.save_post(
  which uuid, in_discipline text, in_caption text, in_lang text, in_client text,
  in_gear text[], in_software text[], in_files jsonb
) returns uuid language sql set search_path = '' as $$
  select private.save_post(which, array[in_discipline], in_caption, in_lang, in_client, in_gear, in_software, in_files)
$$;
drop function private.save_post(uuid, text, text, text, text, text[], text[], jsonb);

revoke execute on function
  private.save_post(uuid, text[], text, text, text, text[], text[], jsonb),
  public.save_post(uuid, text[], text, text, text, text[], text[], jsonb)
  from public, anon, authenticated;
grant execute on function
  private.save_post(uuid, text[], text, text, text, text[], text[], jsonb),
  public.save_post(uuid, text[], text, text, text, text[], text[], jsonb)
  to authenticated;
