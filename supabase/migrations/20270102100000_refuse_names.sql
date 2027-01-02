-- Reviewers and admins can turn someone away at the door because their name isn't a proper one
-- (DPT, 2027-01-02). A person decides that, never the site. Whoever it is about can write another
-- name and send their page in again, but not with the same name.

-- The name that was turned down, until the page is approved. Only its owner, reviewers and admins see it.
alter table public.members add column refused_name text;

alter table public.events
  drop constraint events_what_check,
  add constraint events_what_check check (what in (
    'sent', 'approved', 'returned', 'name refused', 'batch', 'offline', 'online', 'role', 'post hidden', 'post shown',
    'checkmark asked', 'checkmark given', 'checkmark not yet', 'checkmark taken back', 'looks after',
    'certificate given', 'certificate taken back'
  ));

-- Other capitals, spaces or dots don't make it another name. Keep it equal to sameName in app/lib/names.ts.
create function private.same_name(a text, b text) returns boolean
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(a, '[^[:alnum:]]', '', 'g')) = lower(regexp_replace(b, '[^[:alnum:]]', '', 'g'))
$$;

-- `seen` is the name the reviewer looked at. People can still change it while they wait, and a
-- better name must not be turned down because of the old one.
create function private.refuse_name(person uuid, seen text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.must_review();
  update public.profiles set status = 'returned' where id = person and status = 'waiting' and name = seen;
  if not found then raise exception 'not_now'; end if;
  update public.members set note = null, refused_name = seen, decided_at = now() where id = person;
  perform private.note_down(person, 'name refused', seen);
end $$;

create or replace function private.send_page() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select from public.profiles p join public.members m using (id)
    where id = (select auth.uid()) and p.status in ('draft', 'returned') and private.same_name(p.name, m.refused_name)
  ) then raise exception 'name_refused'; end if;
  update public.profiles set status = 'waiting'
    where id = (select auth.uid()) and status in ('draft', 'returned');
  if not found then raise exception 'not_now'; end if;
  update public.members set sent_at = now() where id = (select auth.uid());
  perform private.note_down((select auth.uid()), 'sent');
end $$;

create or replace function private.approve_page(person uuid, in_batch text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.must_review();
  -- An admin may approve their own page, because someone has to be first.
  if person = (select auth.uid()) and private.my_role() <> 'admin' then
    raise exception 'not_yourself' using errcode = '42501';
  end if;
  update public.profiles set status = 'approved', batch = in_batch where id = person and status = 'waiting';
  if not found then raise exception 'not_now'; end if;
  update public.members set note = null, refused_name = null, decided_at = now() where id = person;
  perform private.note_down(person, 'approved', in_batch);
end $$;

create function public.refuse_name(person uuid, seen text) returns void language sql set search_path = ''
  as $$ select private.refuse_name(person, seen) $$;

revoke execute on function
  private.same_name(text, text), private.refuse_name(uuid, text), public.refuse_name(uuid, text)
  from public, anon, authenticated;
grant execute on function private.refuse_name(uuid, text), public.refuse_name(uuid, text) to authenticated;
