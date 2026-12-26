-- Smiles: a small thank you for one post, with or without an account.
--
-- Nobody can read these rows, not even an admin. The functions at the end only
-- say how many Smiles one post has, and whether whoever asks gave one of them.
-- Nothing here adds them up for a person, and nothing may ever do so.

-- ---------- Tables ----------

create table public.smiles (
  post uuid not null references public.posts on delete cascade,
  -- Someone with an account,
  person uuid references auth.users on delete cascade,
  -- or a visitor: a fingerprint of the random code in their browser. The code itself is not kept.
  visitor bytea,
  constraint one_giver check (num_nonnulls(person, visitor) = 1),
  -- One Smile each, whatever the browser says.
  unique (post, person),
  unique (post, visitor)
);
create index smiles_person on public.smiles (person);
create index smiles_visitor on public.smiles (visitor);
alter table public.smiles enable row level security;
revoke all on public.smiles from anon, authenticated;

-- Which visitors smiled from one internet connection today, so that nobody can add Smiles without end.
-- A connection is only kept as a fingerprint, mixed with a secret that changes every night.
create table private.nearby (
  place bytea not null,
  post uuid not null references public.posts on delete cascade,
  visitor bytea not null,
  at timestamptz not null default now(),
  primary key (place, post, visitor)
);
create table private.today (
  id boolean primary key default true check (id),
  secret uuid not null default gen_random_uuid()
);
insert into private.today default values;
alter table private.nearby enable row level security;
alter table private.today enable row level security;

create function private.new_day() returns void
language sql security definer set search_path = '' as $$
  delete from private.nearby;
  update private.today set secret = gen_random_uuid() where id;
$$;
-- Midnight in Jakarta.
select cron.schedule('forget where Smiles came from', '0 17 * * *', 'select private.new_day()');

-- ---------- Who is asking, and about what ----------

create function private.fingerprint(code uuid) returns bytea
language sql immutable set search_path = '' as $$ select sha256(uuid_send(code)) $$;

-- The connection that a question came from. Cloudflare, in front of the database, writes the first of these
-- itself. A browser can put anything at the start of the second, so only its end counts.
create function private.place() returns bytea
language plpgsql stable security definer set search_path = '' as $$
declare
  headers json := nullif(current_setting('request.headers', true), '')::json;
  words text := btrim(coalesce(headers ->> 'cf-connecting-ip', regexp_replace(headers ->> 'x-forwarded-for', '^.*,', '')));
  address inet;
begin
  begin
    address := words::inet;
    -- One home has a whole range of the long addresses.
    if family(address) = 6 then address := network(set_masklen(address, 64)); end if;
  exception when others then address := null;
  end;
  return (select sha256(convert_to(secret || coalesce(host(address), 'somewhere'), 'UTF8')) from private.today);
end $$;

-- A post by its address, if visitors can see it.
create function private.seen_post(in_author text, in_address text) returns public.posts
language sql stable security definer set search_path = '' as $$
  select p.* from public.posts p join public.profiles a on a.id = p.author
  where a.username = in_author and p.address = in_address
    and p.status = 'published' and p.hidden is null and a.status = 'approved' and private.people_open()
$$;

-- ---------- What people can ask for ----------

create function private.smiles_at(in_author text, in_address text, in_visitor uuid, out times int, out given boolean, out own boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  it public.posts := private.seen_post(in_author, in_address);
begin
  if it.id is null then raise exception 'post_gone'; end if;
  select count(*) into times from public.smiles where post = it.id;
  own := it.author is not distinct from me;
  given := case when me is null
    then exists (select from public.smiles where post = it.id and visitor = private.fingerprint(in_visitor))
    else exists (select from public.smiles where post = it.id and person = me) end;
end $$;

-- Gives a Smile, or takes it back. Doing either twice changes nothing.
create function private.smile_at(
  in_author text, in_address text, wanted boolean, in_visitor uuid, out times int, out given boolean, out own boolean
)
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  it public.posts := private.seen_post(in_author, in_address);
  code bytea := private.fingerprint(in_visitor);
  here bytea;
begin
  if it.id is null then raise exception 'post_gone'; end if;
  if wanted is null or (me is null and code is null) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if it.author = me then raise exception 'own_post'; end if;

  if not wanted then
    delete from public.smiles where post = it.id and (person = me or (me is null and visitor = code));
  elsif me is not null then
    insert into public.smiles (post, person) values (it.id, me) on conflict do nothing;
  elsif not exists (select from public.smiles where post = it.id and visitor = code) then
    here := private.place();
    -- One at a time from each connection, so that many at once can't slip past the limits.
    perform pg_advisory_xact_lock(hashtextextended(encode(here, 'hex'), 0));
    insert into private.nearby (place, post, visitor) values (here, it.id, code) on conflict do nothing;
    -- High enough for a whole class on one Wi-Fi.
    if (select count(*) from private.nearby where place = here and post = it.id) > 30
      or (select count(*) from private.nearby where place = here and at > now() - interval '1 hour') > 60
    then raise exception 'many_smiles'; end if;
    insert into public.smiles (post, visitor) values (it.id, code) on conflict do nothing;
  end if;
  select s.times, s.given, s.own into times, given, own from private.smiles_at(in_author, in_address, in_visitor) s;
end $$;

-- Someone signed in: the Smiles they gave in this browser before that are theirs now.
create function private.keep_smiles(in_visitor uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  code bytea := private.fingerprint(in_visitor);
begin
  if me is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  with old as (delete from public.smiles where visitor = code returning post)
  insert into public.smiles (post, person)
    select old.post, me from old join public.posts p on p.id = old.post where p.author <> me
    on conflict do nothing;
end $$;

-- For My work: how many Smiles each of one's own posts has. Post by post, never together.
create function private.my_smiles() returns table (post uuid, times int)
language sql stable security definer set search_path = '' as $$
  select s.post, count(*)::int from public.smiles s join public.posts p on p.id = s.post
  where p.author = (select auth.uid()) group by s.post
$$;

-- ---------- What the website may call ----------

create function public.smiles_at(in_author text, in_address text, in_visitor uuid default null, out times int, out given boolean, out own boolean)
  language sql stable set search_path = '' as $$ select * from private.smiles_at(in_author, in_address, in_visitor) $$;
create function public.smile_at(
  in_author text, in_address text, wanted boolean, in_visitor uuid default null, out times int, out given boolean, out own boolean
) language sql set search_path = '' as $$ select * from private.smile_at(in_author, in_address, wanted, in_visitor) $$;
create function public.keep_smiles(in_visitor uuid) returns void
  language sql set search_path = '' as $$ select private.keep_smiles(in_visitor) $$;
create function public.my_smiles() returns table (post uuid, times int)
  language sql stable set search_path = '' as $$ select * from private.my_smiles() $$;

revoke execute on function
  private.new_day(), private.fingerprint(uuid), private.place(), private.seen_post(text, text),
  private.smiles_at(text, text, uuid), private.smile_at(text, text, boolean, uuid),
  private.keep_smiles(uuid), private.my_smiles(),
  public.smiles_at(text, text, uuid), public.smile_at(text, text, boolean, uuid),
  public.keep_smiles(uuid), public.my_smiles()
  from public, anon, authenticated;
grant execute on function
  private.smiles_at(text, text, uuid), private.smile_at(text, text, boolean, uuid),
  public.smiles_at(text, text, uuid), public.smile_at(text, text, boolean, uuid)
  to anon, authenticated;
grant execute on function
  private.keep_smiles(uuid), private.my_smiles(), public.keep_smiles(uuid), public.my_smiles()
  to authenticated;
