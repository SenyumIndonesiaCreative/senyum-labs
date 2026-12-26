-- Checkmarks: someone looked at a person's work in one discipline and says "yes, this is it".
--
-- `checkmarks` has only what visitors may see. `checkmark_requests` has the
-- question and the answer, for that person and for whoever looks at the work.
-- Nobody writes into either of them. The functions at the end do it.
--
-- The disciplines here have no foreign key, like those on pages and posts.
-- A backup is put back after emptying the list of disciplines, and a key would forbid that.

-- ---------- Tables ----------

create table public.checkmarks (
  person uuid not null references public.profiles on delete cascade,
  discipline text not null,
  primary key (person, discipline)
);

-- The latest question for each discipline. What came before is in `events`.
create table public.checkmark_requests (
  person uuid not null references public.profiles on delete cascade,
  discipline text not null,
  state text not null default 'asked' check (state in ('asked', 'given', 'not yet', 'taken back')),
  -- From whoever looked. The person reads it, without a name.
  note text check (length(note) between 1 and 500),
  asked_at timestamptz not null default now(),
  decided_at timestamptz,
  primary key (person, discipline),
  constraint answered check ((state = 'asked') = (decided_at is null)),
  constraint explained check (state in ('asked', 'given') or note is not null)
);

-- Which disciplines a reviewer looks after. Admins look after all of them, so they aren't in here.
create table public.looks_after (
  person uuid not null references public.members on delete cascade,
  discipline text not null,
  primary key (person, discipline)
);

alter table public.events
  add column discipline text,
  drop constraint events_what_check,
  add constraint events_what_check check (what in (
    'sent', 'approved', 'returned', 'batch', 'offline', 'online', 'role', 'post hidden', 'post shown',
    'checkmark asked', 'checkmark given', 'checkmark not yet', 'checkmark taken back', 'looks after'
  ));

-- ---------- Who can read what ----------

alter table public.checkmarks enable row level security;
alter table public.checkmark_requests enable row level security;
alter table public.looks_after enable row level security;
revoke all on public.checkmarks, public.checkmark_requests, public.looks_after from anon, authenticated;
grant select on public.checkmarks to anon, authenticated;
grant select on public.checkmark_requests, public.looks_after to authenticated;

create policy "Checkmarks follow the person" on public.checkmarks
  for select to anon, authenticated using (exists (select from public.profiles p where p.id = person));
create policy "People read their own requests, reviewers read everyone's" on public.checkmark_requests
  for select to authenticated using (person = (select auth.uid()) or (select private.is_reviewer()));
create policy "People read what they look after, reviewers read everyone's" on public.looks_after
  for select to authenticated using (person = (select auth.uid()) or (select private.is_reviewer()));

-- ---------- What happens by itself ----------

-- Whoever stops being a reviewer looks after nothing, also when they become one again later.
create function private.notice_role() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role <> 'reviewer' then delete from public.looks_after where person = new.id; end if;
  return null;
end $$;
create trigger notice_role after update of role on public.members
  for each row execute function private.notice_role();

-- Visitors see a checkmark, so the website has to be built again.
create function private.notice_checkmark() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select from public.profiles where id = coalesce(new.person, old.person) and status = 'approved') then
    perform private.site_changed();
  end if;
  return null;
end $$;
create trigger notice_checkmark after insert or delete on public.checkmarks
  for each row execute function private.notice_checkmark();

-- ---------- What people can ask for ----------

create function private.note_checkmark(person uuid, what text, discipline text, detail text) returns void
language sql security definer set search_path = '' as $$
  insert into public.events (actor, person, what, discipline, detail)
  values ((select auth.uid()), person, what, discipline, detail)
$$;

-- Whether there is anything to look at: an approved page that names the discipline, with a post in it that visitors see.
create function private.shows_work(whose uuid, in_discipline text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.profiles p join public.posts w on w.author = p.id
    where p.id = whose and p.status = 'approved' and in_discipline = any (p.disciplines)
      and w.status = 'published' and w.hidden is null and in_discipline = any (w.disciplines)
  )
$$;

-- "Could someone look at my work?"
create function private.ask_checkmark(in_discipline text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if not coalesce(private.shows_work(me, in_discipline), false) then raise exception 'work_missing'; end if;
  insert into public.checkmark_requests as r (person, discipline) values (me, in_discipline)
  on conflict (person, discipline) do update
    set state = 'asked', note = null, asked_at = now(), decided_at = null
    where r.state in ('not yet', 'taken back');
  if not found then raise exception 'not_now'; end if;
  perform private.note_checkmark(me, 'checkmark asked', in_discipline, null);
end $$;

-- Admins may decide about anyone, themselves included. A reviewer only where they look after things, and never about themselves.
create function private.must_look_after(whose uuid, in_discipline text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.must_review();
  if private.my_role() = 'admin' then return; end if;
  if whose = (select auth.uid()) then raise exception 'not_yourself' using errcode = '42501'; end if;
  if not exists (select from public.looks_after where person = (select auth.uid()) and discipline = in_discipline) then
    raise exception 'not_yours' using errcode = '42501';
  end if;
end $$;

-- The answer to a question: yes, or not yet and why.
create function private.answer_checkmark(whose uuid, in_discipline text, yes boolean, words text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.must_look_after(whose, in_discipline);
  words := nullif(btrim(words), '');
  if yes is null then raise exception 'not_now'; end if;
  if not yes and words is null then raise exception 'note_missing'; end if;
  update public.checkmark_requests
    set state = case when yes then 'given' else 'not yet' end, note = words, decided_at = now()
    where person = whose and discipline = in_discipline and state = 'asked';
  if not found then raise exception 'not_now'; end if;
  if yes then
    if not private.shows_work(whose, in_discipline) then raise exception 'work_missing'; end if;
    insert into public.checkmarks (person, discipline) values (whose, in_discipline);
  end if;
  perform private.note_checkmark(whose, case when yes then 'checkmark given' else 'checkmark not yet' end, in_discipline, words);
end $$;

create function private.take_checkmark(whose uuid, in_discipline text, words text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.must_look_after(whose, in_discipline);
  words := nullif(btrim(words), '');
  if words is null then raise exception 'note_missing'; end if;
  delete from public.checkmarks where person = whose and discipline = in_discipline;
  if not found then raise exception 'not_now'; end if;
  update public.checkmark_requests set state = 'taken back', note = words, decided_at = now()
    where person = whose and discipline = in_discipline;
  perform private.note_checkmark(whose, 'checkmark taken back', in_discipline, words);
end $$;

-- Only admins choose what a reviewer looks after.
create function private.set_looks_after(whose uuid, in_disciplines text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.my_role() is distinct from 'admin' then raise exception 'admins_only' using errcode = '42501'; end if;
  in_disciplines := private.tidy_list(in_disciplines);
  if exists (select from unnest(in_disciplines) d where not exists (select from public.disciplines where id = d)) then
    raise exception 'unknown_discipline';
  end if;
  -- Locked, so that nobody stops being a reviewer in the meantime.
  perform from public.members where id = whose and role = 'reviewer' for update;
  if not found then raise exception 'not_now'; end if;
  delete from public.looks_after where person = whose;
  insert into public.looks_after (person, discipline) select whose, d from unnest(in_disciplines) d;
  perform private.note_down(whose, 'looks after', array_to_string(in_disciplines, ','));
end $$;

-- ---------- What the website may call ----------

create function public.ask_checkmark(in_discipline text) returns void language sql set search_path = ''
  as $$ select private.ask_checkmark(in_discipline) $$;
create function public.answer_checkmark(whose uuid, in_discipline text, yes boolean, words text) returns void
  language sql set search_path = '' as $$ select private.answer_checkmark(whose, in_discipline, yes, words) $$;
create function public.take_checkmark(whose uuid, in_discipline text, words text) returns void
  language sql set search_path = '' as $$ select private.take_checkmark(whose, in_discipline, words) $$;
create function public.set_looks_after(whose uuid, in_disciplines text[]) returns void
  language sql set search_path = '' as $$ select private.set_looks_after(whose, in_disciplines) $$;

revoke execute on function
  private.notice_role(), private.notice_checkmark(), private.note_checkmark(uuid, text, text, text),
  private.shows_work(uuid, text), private.must_look_after(uuid, text),
  private.ask_checkmark(text), private.answer_checkmark(uuid, text, boolean, text),
  private.take_checkmark(uuid, text, text), private.set_looks_after(uuid, text[]),
  public.ask_checkmark(text), public.answer_checkmark(uuid, text, boolean, text),
  public.take_checkmark(uuid, text, text), public.set_looks_after(uuid, text[])
  from public, anon, authenticated;
grant execute on function
  private.ask_checkmark(text), private.answer_checkmark(uuid, text, boolean, text),
  private.take_checkmark(uuid, text, text), private.set_looks_after(uuid, text[]),
  public.ask_checkmark(text), public.answer_checkmark(uuid, text, boolean, text),
  public.take_checkmark(uuid, text, text), public.set_looks_after(uuid, text[])
  to authenticated;
