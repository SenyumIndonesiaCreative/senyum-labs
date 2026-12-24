-- People's work: what a post is, which Google Drive files it shows, and how the
-- website hears about a change.
--
-- Nobody writes into these tables directly, not even their own posts. The
-- functions at the end do it, and each of them checks who is asking.
-- Two keys are needed, and both are kept in Supabase's Vault, never here:
--   google_drive    lets private.look_at ask Google about files that are shared with everyone
--   github_rebuild  lets private.ask_rebuild start the workflow that builds the website

create extension if not exists http with schema extensions;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- ---------- Tables ----------

-- What Google says about a file. Only written after asking Google, so nobody can claim that a file is fine.
create table public.files (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{20,200}$'),
  -- Google adds this to links of some older files.
  resource_key text check (resource_key ~ '^[A-Za-z0-9_-]{1,100}$'),
  kind text check (kind in ('photo', 'gif', 'video', 'audio', 'other')),
  width int check (width > 0),
  height int check (height > 0),
  -- Whether Google has a picture of it. A new video takes a few minutes, and sound never has one.
  pictured boolean not null default false,
  -- Shared as Editor: anyone with the link could change the original.
  editable boolean not null default false,
  -- 'closed' is a file that visitors can't open: not shared, or gone.
  state text not null default 'closed' check (state in ('ready', 'closed')),
  -- Nights in a row on which it could not be found.
  missed int not null default 0,
  checked_at timestamptz not null default now(),
  constraint seen check (state = 'closed' or kind is not null)
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references public.profiles on delete cascade,
  -- /people/<username>/<address>. Made when the post first goes up, and never changed after that.
  address text check (address ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(address) <= 60),
  discipline text,
  -- Written by the person, in their own language. Never translated.
  caption text check (length(caption) between 1 and 600),
  lang text not null default 'id' check (lang in ('id', 'en')),
  client text check (length(client) between 1 and 80),
  gear text[] not null default '{}' check (cardinality(gear) <= 20),
  software text[] not null default '{}' check (cardinality(software) <= 20),
  status text not null default 'draft' check (status in ('draft', 'published')),
  -- An admin's words on why visitors can't see it. Its author reads them too.
  hidden text check (length(hidden) between 1 and 500),
  -- Where the author hung it. It never says anything about how good a post is.
  place int not null default 0,
  published_at timestamptz,
  changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (author, address),
  constraint complete check (
    status = 'draft'
    or (address is not null and discipline is not null and cardinality(gear) + cardinality(software) > 0)
  )
);

create table public.post_files (
  post uuid not null references public.posts on delete cascade,
  -- The first, 0, is the picture on the wall.
  place int not null check (place between 0 and 9),
  file text not null references public.files,
  original_url text not null
    check (original_url ~ '^https://(drive|docs)\.google\.com/' and length(original_url) <= 500),
  primary key (post, place),
  unique (post, file)
);
create index post_files_file on public.post_files (file);

alter table public.events drop constraint events_what_check, add constraint events_what_check check (
  what in ('sent', 'approved', 'returned', 'batch', 'offline', 'online', 'role', 'post hidden', 'post shown')
);

-- When something changed that visitors see, and when GitHub was last asked to build the website again.
create table private.site (
  id boolean primary key default true check (id),
  changed_at timestamptz,
  asked_at timestamptz,
  request bigint,
  -- What GitHub answered, if it refused.
  problem text
);
insert into private.site default values;

-- How often someone asked about a file, so that nobody can use up what Google allows.
create table private.looks (
  person uuid not null references auth.users on delete cascade,
  at timestamptz not null default now()
);
create index looks_person on private.looks (person, at);

-- ---------- Who can read what ----------

alter table public.files enable row level security;
alter table public.posts enable row level security;
alter table public.post_files enable row level security;
alter table private.site enable row level security;
alter table private.looks enable row level security;
revoke all on public.files, public.posts, public.post_files from anon, authenticated;
grant select on public.files, public.posts, public.post_files to anon, authenticated;

-- Whether the author may be seen is already decided by the rules on profiles, which also count in here.
create policy "Visitors read published posts of people they may see" on public.posts
  for select to anon using (
    status = 'published' and hidden is null and exists (select from public.profiles p where p.id = author)
  );
create policy "Members read published posts and all of their own" on public.posts
  for select to authenticated using (
    author = (select auth.uid())
    or (
      status = 'published' and (hidden is null or (select private.is_reviewer()))
      and exists (select from public.profiles p where p.id = author)
    )
  );
create policy "Files follow their post" on public.post_files
  for select to anon, authenticated using (exists (select from public.posts p where p.id = post));
create policy "What Google says follows the post" on public.files
  for select to anon, authenticated using (exists (select from public.post_files f where f.file = files.id));

-- ---------- Asking Google ----------

create function private.secret(called text) returns text
language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = called
$$;

-- The only place that talks to Google. The tests put their own answers here.
create function private.ask_google(file text, resource_key text, out status int, out body jsonb)
language plpgsql security definer set search_path = '' as $$
declare
  key text := private.secret('google_drive');
  answer extensions.http_response;
begin
  if key is null then raise exception 'google_not_ready'; end if;
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '5000');
  answer := extensions.http((
    'GET',
    'https://www.googleapis.com/drive/v3/files/' || file || '?supportsAllDrives=true&fields=' ||
      'mimeType,trashed,hasThumbnail,imageMediaMetadata(width,height,rotation),' ||
      'videoMediaMetadata(width,height),capabilities(canEdit)',
    array[extensions.http_header('X-Goog-Api-Key', key)] || case when resource_key is null then '{}' else
      array[extensions.http_header('X-Goog-Drive-Resource-Keys', file || '/' || resource_key)] end,
    null, null
  )::extensions.http_request);
  status := answer.status;
  body := case when answer.status = 200 then answer.content::jsonb end;
exception
  when raise_exception then raise;
  -- No connection, or no answer in time.
  when others then status := 0;
end $$;

-- What a file is, in our own words. No answer at all means that Google was too busy to say.
create function private.look_at(file text, resource_key text) returns public.files
language plpgsql security definer set search_path = '' as $$
declare
  answer record;
  mime text;
  meta jsonb;
  it public.files;
begin
  answer := private.ask_google(file, resource_key);
  it.id := file;
  it.resource_key := resource_key;
  it.missed := 0;
  it.checked_at := now();
  it.pictured := false;
  it.editable := false;
  if answer.status = 404 or coalesce((answer.body ->> 'trashed')::boolean, false) then
    it.state := 'closed';
    return it;
  end if;
  if answer.status <> 200 then return null; end if;

  mime := answer.body ->> 'mimeType';
  it.kind := case
    when mime = 'image/gif' then 'gif'
    when mime like 'image/%' then 'photo'
    when mime like 'video/%' then 'video'
    when mime like 'audio/%' then 'audio'
    when mime = 'application/pdf' then 'other'
  end;
  if it.kind is null then raise exception 'unfit'; end if;
  meta := coalesce(answer.body -> 'imageMediaMetadata', answer.body -> 'videoMediaMetadata');
  it.width := nullif((meta ->> 'width')::int, 0);
  it.height := nullif((meta ->> 'height')::int, 0);
  -- A phone often stores a standing photo lying down, with a note to turn it.
  if (meta ->> 'rotation')::int % 2 = 1 then
    select it.height, it.width into it.width, it.height;
  end if;
  it.pictured := coalesce((answer.body ->> 'hasThumbnail')::boolean, false) and it.kind <> 'audio';
  it.editable := coalesce((answer.body #>> '{capabilities,canEdit}')::boolean, false);
  it.state := 'ready';
  return it;
end $$;

create function private.keep_file(it public.files) returns void
language sql security definer set search_path = '' as $$
  insert into public.files select it.*
  on conflict (id) do update set
    resource_key = excluded.resource_key, kind = excluded.kind, width = excluded.width, height = excluded.height,
    pictured = excluded.pictured, editable = excluded.editable, state = excluded.state,
    missed = excluded.missed, checked_at = excluded.checked_at
$$;

-- "Can visitors see this file?"
create function private.check_file(file text, resource_key text) returns public.files
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  it public.files;
begin
  if me is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if file !~ '^[A-Za-z0-9_-]{20,200}$' or resource_key !~ '^[A-Za-z0-9_-]{1,100}$' then
    raise exception 'unfit';
  end if;
  delete from private.looks where person = me and at < now() - interval '1 minute';
  if (select count(*) from private.looks where person = me) >= 40 then raise exception 'slow_down'; end if;
  insert into private.looks (person) values (me);

  it := private.look_at(file, resource_key);
  if it.id is null then raise exception 'google_busy'; end if;
  if it.state = 'ready' then
    perform private.keep_file(it);
  else
    -- Someone with a wrong link must not be able to close a file that hangs on another person's wall.
    insert into public.files (id, resource_key) values (file, resource_key) on conflict (id) do nothing;
  end if;
  return it;
end $$;

-- Every night: is everything still there? A file has to be missing twice before anyone hears about it.
create function private.recheck_files() returns void
language plpgsql security definer set search_path = '' as $$
declare
  old public.files;
  it public.files;
  silent int := 0;
begin
  delete from private.looks where at < now() - interval '1 hour';
  delete from public.files f
    where checked_at < now() - interval '7 days' and not exists (select from public.post_files where file = f.id);
  if private.secret('google_drive') is null then return; end if;
  for old in
    select f.* from public.files f where exists (select from public.post_files where file = f.id)
    order by checked_at limit 1000
  loop
    begin
      it := private.look_at(old.id, old.resource_key);
    exception when raise_exception then
      it := old;
      it.state := 'closed';
    end;
    if it.id is null then
      silent := silent + 1;
      exit when silent > 5;
      continue;
    end if;
    silent := 0;
    if it.state = 'ready' then
      perform private.keep_file(it);
    else
      update public.files set missed = missed + 1, checked_at = now(),
        state = case when missed >= 1 then 'closed' else state end
        where id = old.id;
    end if;
  end loop;
end $$;

-- ---------- What people can ask for ----------

create function private.tidy(words text) returns text
language sql immutable set search_path = '' as $$
  select nullif(btrim(regexp_replace(words, '\s+', ' ', 'g')), '')
$$;

-- Each only once, however it is written, in the order they were given.
create function private.tidy_list(list text[]) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(word order by at), '{}') from (
    select distinct on (lower(word)) word, at
    from (select private.tidy(w) as word, at from unnest(list) with ordinality as l (w, at)) as t
    where word is not null order by lower(word), at
  ) as once
$$;

-- The post, if it belongs to whoever is asking. It stays theirs alone until they are done.
create function private.my_post(which uuid) returns public.posts
language plpgsql security definer set search_path = '' as $$
declare
  it public.posts;
begin
  select * into it from public.posts where id = which and author = (select auth.uid()) for update;
  if it.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  return it;
end $$;

-- What a post needs before visitors may see it.
create function private.must_be_ready(which uuid) returns void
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
  if it.discipline is null then raise exception 'discipline_missing'; end if;
  if cardinality(it.gear) + cardinality(it.software) = 0 then raise exception 'kit_missing'; end if;
end $$;

-- Saves everything about one post at once. Without a post, it starts a new draft.
create function private.save_post(
  which uuid, in_discipline text, in_caption text, in_lang text, in_client text,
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
  if in_discipline is not null and not exists (select from public.disciplines where id = in_discipline) then
    raise exception 'unknown_discipline';
  end if;
  in_gear := private.tidy_list(in_gear);
  in_software := private.tidy_list(in_software);
  if exists (select from unnest(in_gear || in_software) w where length(w) > 60) then raise exception 'too_long'; end if;
  if jsonb_array_length(coalesce(in_files, '[]')) > 10 then raise exception 'too_many_files'; end if;

  update public.posts set
    discipline = in_discipline, caption = private.tidy(in_caption), lang = in_lang, client = private.tidy(in_client),
    gear = in_gear, software = in_software, changed_at = now()
    where id = it.id;
  delete from public.post_files where post = it.id;
  insert into public.post_files (post, place, file, original_url)
    select it.id, (at - 1)::int, f ->> 'id', f ->> 'url'
    from jsonb_array_elements(coalesce(in_files, '[]')) with ordinality as l (f, at);
  if it.status = 'published' then perform private.must_be_ready(it.id); end if;
  return it.id;
end $$;

-- A few words that say what the post is, for its address: from its story, its client, or what it is.
create function private.new_address(it public.posts) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  words text;
  base text;
  try text;
  n int := 1;
begin
  foreach words in array array[it.caption, it.client, it.discipline] loop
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

-- Hangs a post on the wall, where visitors see it. Answers with its address.
create function private.publish_post(which uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  it public.posts := private.my_post(which);
begin
  if it.status = 'published' then return it.address; end if;
  -- Locked, so that two new posts can't end up with one address.
  perform from public.profiles where id = it.author and status in ('approved', 'offline') for update;
  if not found then raise exception 'not_approved'; end if;
  perform private.must_be_ready(which);
  update public.posts set
    status = 'published', changed_at = now(),
    address = coalesce(address, private.new_address(it)),
    -- A new post goes first. One that comes back returns to its old place.
    place = case when published_at is null
      then (select coalesce(min(p.place), 1) - 1 from public.posts p where p.author = it.author and p.published_at is not null)
      else place end,
    published_at = coalesce(published_at, now())
    where id = which returning address into it.address;
  return it.address;
end $$;

-- Takes a post off the wall. It becomes a draft again.
create function private.withdraw_post(which uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.my_post(which);
  update public.posts set status = 'draft', changed_at = now() where id = which;
end $$;

create function private.delete_post(which uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.my_post(which);
  delete from public.posts where id = which;
end $$;

-- The author's own order. Posts that are not in the list, or not theirs, stay as they are.
create function private.order_posts(which uuid[]) returns void
language sql security definer set search_path = '' as $$
  update public.posts p set place = l.at::int, changed_at = now()
  from unnest(which) with ordinality as l (id, at)
  where p.id = l.id and p.author = (select auth.uid()) and p.place is distinct from l.at::int
$$;

-- Only admins. The author reads why.
create function private.hide_post(which uuid, words text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  whose uuid;
begin
  if private.my_role() is distinct from 'admin' then raise exception 'admins_only' using errcode = '42501'; end if;
  if private.tidy(words) is null then raise exception 'note_missing'; end if;
  update public.posts set hidden = btrim(words) where id = which and status = 'published' returning author into whose;
  if whose is null then raise exception 'not_now'; end if;
  perform private.note_down(whose, 'post hidden', btrim(words));
end $$;

create function private.show_post(which uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  whose uuid;
begin
  if private.my_role() is distinct from 'admin' then raise exception 'admins_only' using errcode = '42501'; end if;
  update public.posts set hidden = null where id = which and hidden is not null returning author into whose;
  if whose is null then raise exception 'not_now'; end if;
  perform private.note_down(whose, 'post shown');
end $$;

-- What people used most often, to choose from while writing. Only from published posts, and only the names.
create function private.common_kit() returns table (kind text, name text)
language sql stable security definer set search_path = '' as $$
  with used as (
    select 'gear' as kind, unnest(gear) as name from public.posts where status = 'published' and hidden is null
    union all
    select 'software', unnest(software) from public.posts where status = 'published' and hidden is null
  ), counted as (
    -- "lightroom" and "Lightroom" are one thing, written the way most people write it.
    select kind, mode() within group (order by used.name) as name, count(*) as times from used
    group by kind, lower(used.name)
  ), first as (
    select *, row_number() over (partition by kind order by times desc, counted.name) as turn from counted
  )
  select kind, first.name from first where turn <= 100 order by kind, turn
$$;

-- ---------- Building the website again ----------

create function private.site_changed() returns void
language sql security definer set search_path = '' as $$
  update private.site set changed_at = clock_timestamp() where private.people_open()
$$;

create function private.notice_post() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if 'published' in (old.status, new.status) then perform private.site_changed(); end if;
  return null;
end $$;
create trigger notice_post after insert or update or delete on public.posts
  for each row execute function private.notice_post();

create function private.notice_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if 'approved' in (old.status, new.status) then perform private.site_changed(); end if;
  return null;
end $$;
create trigger notice_profile after update or delete on public.profiles
  for each row execute function private.notice_profile();

create function private.notice_file() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (old.kind, old.width, old.height, old.resource_key, old.pictured)
      is distinct from (new.kind, new.width, new.height, new.resource_key, new.pictured)
    and exists (select from public.post_files f join public.posts p on p.id = f.post where f.file = new.id and p.status = 'published')
  then perform private.site_changed(); end if;
  return null;
end $$;
create trigger notice_file after update on public.files
  for each row execute function private.notice_file();

create function private.notice_opening() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update private.site set changed_at = clock_timestamp();
  return null;
end $$;
create trigger notice_opening after update on public.settings
  for each row execute function private.notice_opening();

-- Once a minute, so that many changes together are one build. GitHub gets fifteen minutes' rest after it refused.
create function private.ask_rebuild() returns void
language plpgsql security definer set search_path = '' as $$
declare
  it private.site;
  key text;
  answer record;
begin
  select * into it from private.site for update;
  if it.request is not null then
    select status_code, error_msg, timed_out into answer from net._http_response where id = it.request;
    if found then
      if answer.status_code between 200 and 299 then
        update private.site set request = null, problem = null;
        it.problem := null;
      else
        update private.site set request = null, problem = coalesce(answer.status_code::text, answer.error_msg, 'no answer');
        it.problem := 'refused';
      end if;
    elsif it.asked_at > now() - interval '5 minutes' then
      return;
    end if;
  end if;
  if it.changed_at is null then return; end if;
  if it.problem is null and it.asked_at >= it.changed_at then return; end if;
  if it.problem is not null and it.asked_at > now() - interval '15 minutes' then return; end if;
  key := private.secret('github_rebuild');
  if key is null then return; end if;
  update private.site set asked_at = clock_timestamp(), request = net.http_post(
    url := 'https://api.github.com/repos/SenyumIndonesiaCreative/senyum-labs/actions/workflows/site.yml/dispatches',
    body := '{"ref": "main"}'::jsonb,
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || key, 'Accept', 'application/vnd.github+json',
      'Content-Type', 'application/json', 'User-Agent', 'senyum-labs'
    )
  );
end $$;

-- For reviewers and admins: whether the website still follows what people change.
create function private.site_trouble() returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.must_review();
  return (select problem is not null or (changed_at > coalesce(asked_at, '-infinity') and changed_at < now() - interval '15 minutes')
    from private.site);
end $$;

select cron.schedule('rebuild the website', '* * * * *', 'select private.ask_rebuild()');
select cron.schedule('look for missing files', '41 18 * * *', 'select private.recheck_files()');
-- Otherwise the list of what ran would grow by a line every minute.
select cron.schedule('forget old runs', '11 18 * * *', $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);

-- ---------- What the website may call ----------

create function public.check_file(file text, resource_key text default null) returns public.files
  language sql set search_path = '' as $$ select private.check_file(file, resource_key) $$;
create function public.save_post(
  which uuid, in_discipline text, in_caption text, in_lang text, in_client text,
  in_gear text[], in_software text[], in_files jsonb
) returns uuid language sql set search_path = '' as $$
  select private.save_post(which, in_discipline, in_caption, in_lang, in_client, in_gear, in_software, in_files)
$$;
create function public.publish_post(which uuid) returns text language sql set search_path = ''
  as $$ select private.publish_post(which) $$;
create function public.withdraw_post(which uuid) returns void language sql set search_path = ''
  as $$ select private.withdraw_post(which) $$;
create function public.delete_post(which uuid) returns void language sql set search_path = ''
  as $$ select private.delete_post(which) $$;
create function public.order_posts(which uuid[]) returns void language sql set search_path = ''
  as $$ select private.order_posts(which) $$;
create function public.hide_post(which uuid, words text) returns void language sql set search_path = ''
  as $$ select private.hide_post(which, words) $$;
create function public.show_post(which uuid) returns void language sql set search_path = ''
  as $$ select private.show_post(which) $$;
create function public.common_kit() returns table (kind text, name text) language sql stable set search_path = ''
  as $$ select * from private.common_kit() $$;
create function public.site_trouble() returns boolean language sql stable set search_path = ''
  as $$ select private.site_trouble() $$;

revoke execute on function
  private.secret(text), private.ask_google(text, text), private.look_at(text, text), private.keep_file(public.files),
  private.check_file(text, text), private.recheck_files(), private.tidy(text), private.tidy_list(text[]),
  private.my_post(uuid), private.must_be_ready(uuid),
  private.save_post(uuid, text, text, text, text, text[], text[], jsonb), private.new_address(public.posts),
  private.publish_post(uuid), private.withdraw_post(uuid), private.delete_post(uuid), private.order_posts(uuid[]),
  private.hide_post(uuid, text), private.show_post(uuid), private.common_kit(), private.site_changed(),
  private.notice_post(), private.notice_profile(), private.notice_file(), private.notice_opening(),
  private.ask_rebuild(), private.site_trouble(),
  public.check_file(text, text), public.save_post(uuid, text, text, text, text, text[], text[], jsonb),
  public.publish_post(uuid), public.withdraw_post(uuid), public.delete_post(uuid), public.order_posts(uuid[]),
  public.hide_post(uuid, text), public.show_post(uuid), public.common_kit(), public.site_trouble()
  from public, anon, authenticated;
grant execute on function
  private.check_file(text, text), private.save_post(uuid, text, text, text, text, text[], text[], jsonb),
  private.publish_post(uuid), private.withdraw_post(uuid), private.delete_post(uuid), private.order_posts(uuid[]),
  private.hide_post(uuid, text), private.show_post(uuid), private.common_kit(), private.site_trouble(),
  public.check_file(text, text), public.save_post(uuid, text, text, text, text, text[], text[], jsonb),
  public.publish_post(uuid), public.withdraw_post(uuid), public.delete_post(uuid), public.order_posts(uuid[]),
  public.hide_post(uuid, text), public.show_post(uuid), public.common_kit(), public.site_trouble()
  to authenticated;
