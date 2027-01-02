-- Certificates: a finished PDF in Google Drive that the house gives to one person.
--
-- Only that person, reviewers and admins know about it. Visitors never do, so nothing
-- here builds the website again, and nobody's page says who has one.
-- Nobody writes into the table directly. The functions at the end do it.

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  person uuid not null references public.profiles on delete cascade,
  -- One certificate is for one person, so the same file can't be given twice.
  file text not null unique check (file ~ '^[A-Za-z0-9_-]{20,200}$'),
  resource_key text check (resource_key ~ '^[A-Za-z0-9_-]{1,100}$'),
  original_url text not null
    check (original_url ~ '^https://(drive|docs)\.google\.com/' and length(original_url) <= 500),
  -- What Google said it is: a picture, or 'other' for a PDF.
  kind text not null check (kind in ('photo', 'other')),
  given_at timestamptz not null default now()
);
create index certificates_person on public.certificates (person);

alter table public.events
  drop constraint events_what_check,
  add constraint events_what_check check (what in (
    'sent', 'approved', 'returned', 'batch', 'offline', 'online', 'role', 'post hidden', 'post shown',
    'checkmark asked', 'checkmark given', 'checkmark not yet', 'checkmark taken back', 'looks after',
    'certificate given', 'certificate taken back'
  ));

alter table public.certificates enable row level security;
revoke all on public.certificates from anon, authenticated;
grant select on public.certificates to authenticated;
create policy "People read their own certificates, reviewers read everyone's" on public.certificates
  for select to authenticated using (person = (select auth.uid()) or (select private.is_reviewer()));

-- Admins may give one to anyone, themselves included. A reviewer never to themselves.
create function private.must_give(whose uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.must_review();
  if whose = (select auth.uid()) and private.my_role() is distinct from 'admin' then
    raise exception 'not_yourself' using errcode = '42501';
  end if;
end $$;

create function private.give_certificate(whose uuid, in_file text, in_url text, in_key text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  it public.files;
begin
  perform private.must_give(whose);
  if not exists (select from public.profiles where id = whose and status in ('approved', 'offline')) then
    raise exception 'not_now';
  end if;
  if in_file is null or in_file !~ '^[A-Za-z0-9_-]{20,200}$' or in_key !~ '^[A-Za-z0-9_-]{1,100}$' then
    raise exception 'certificate_unfit';
  end if;
  if exists (select from public.certificates where file = in_file) then raise exception 'certificate_used'; end if;
  begin
    it := private.look_at(in_file, in_key);
  exception when raise_exception then
    -- Any other kind of file than a post could hold.
    if sqlerrm = 'unfit' then raise exception 'certificate_unfit'; end if;
    raise;
  end;
  if it.id is null then raise exception 'google_busy'; end if;
  if it.state <> 'ready' then raise exception 'certificate_closed'; end if;
  if it.kind not in ('photo', 'other') then raise exception 'certificate_unfit'; end if;
  insert into public.certificates (person, file, resource_key, original_url, kind)
    values (whose, in_file, in_key, in_url, it.kind)
    on conflict (file) do nothing;
  if not found then raise exception 'certificate_used'; end if;
  perform private.note_down(whose, 'certificate given', null);
end $$;

create function private.take_certificate(which uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  whose uuid;
begin
  perform private.must_review();
  select person into whose from public.certificates where id = which;
  if whose is null then raise exception 'not_now'; end if;
  perform private.must_give(whose);
  delete from public.certificates where id = which;
  if not found then raise exception 'not_now'; end if;
  perform private.note_down(whose, 'certificate taken back', null);
end $$;

create function public.give_certificate(whose uuid, in_file text, in_url text, in_key text default null) returns void
  language sql set search_path = '' as $$ select private.give_certificate(whose, in_file, in_url, in_key) $$;
create function public.take_certificate(which uuid) returns void
  language sql set search_path = '' as $$ select private.take_certificate(which) $$;

revoke execute on function
  private.must_give(uuid), private.give_certificate(uuid, text, text, text), private.take_certificate(uuid),
  public.give_certificate(uuid, text, text, text), public.take_certificate(uuid)
  from public, anon, authenticated;
grant execute on function
  private.give_certificate(uuid, text, text, text), private.take_certificate(uuid),
  public.give_certificate(uuid, text, text, text), public.take_certificate(uuid)
  to authenticated;
