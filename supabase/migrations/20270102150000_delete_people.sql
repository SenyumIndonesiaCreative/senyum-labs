-- Admins can delete someone else's account from the door, for example when one person has two
-- (DPT, 2027-01-02). Everything that hangs on it goes too: the page, posts and certificates.

-- `seen` is the status the admin looked at. Two accounts of one person can have the same name, and
-- a page that was sent in or approved in the meantime is no longer the one they chose to delete.
create function private.delete_person(whose uuid, seen text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.my_role() is distinct from 'admin' then
    raise exception 'admins_only' using errcode = '42501';
  end if;
  if whose = (select auth.uid()) then
    raise exception 'not_yourself' using errcode = '42501';
  end if;
  -- An admin is never deleted in one step. Someone has to take that role back first.
  perform from public.members where id = whose and role <> 'admin' for update;
  if not found then raise exception 'not_now'; end if;
  perform from public.profiles where id = whose and status = seen for update;
  if not found then raise exception 'not_now'; end if;
  delete from auth.users where id = whose;
end $$;

create function public.delete_person(whose uuid, seen text) returns void language sql set search_path = ''
  as $$ select private.delete_person(whose, seen) $$;

-- The pictures can only be removed through storage, so the site does that right after. Admins get to
-- portraits of accounts that are gone, and never to those of anyone who is still here.
create function private.left_behind(file text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() = 'admin', false)
    and not exists (select from public.profiles where id::text = split_part(file, '/', 1))
$$;
create policy "Admins find portraits of deleted accounts" on storage.objects
  for select to authenticated using (bucket_id = 'portraits' and private.left_behind(name));
create policy "Admins clear away portraits of deleted accounts" on storage.objects
  for delete to authenticated using (bucket_id = 'portraits' and private.left_behind(name));

revoke execute on function
  private.delete_person(uuid, text), public.delete_person(uuid, text), private.left_behind(text)
  from public, anon, authenticated;
grant execute on function
  private.delete_person(uuid, text), public.delete_person(uuid, text), private.left_behind(text)
  to authenticated;
