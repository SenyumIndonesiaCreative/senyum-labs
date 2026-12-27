-- The cover of a video, chosen by its author: a moment in the video itself.
--
-- Only the moment is kept, never a picture. scripts/stills.ts takes the picture
-- from the video in Google Drive while the website is built.

-- In thousandths of a second from the start. Without one, the website chooses.
alter table public.post_files add column moment int check (moment between 0 and 86400000);

-- As before, and now each file may come with a moment. Only a video has any.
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
  insert into public.post_files (post, place, file, original_url, moment)
    select it.id, (at - 1)::int, f ->> 'id', f ->> 'url',
      case when exists (select from public.files where id = f ->> 'id' and kind = 'video') then (f ->> 'moment')::int end
    from jsonb_array_elements(coalesce(in_files, '[]')) with ordinality as l (f, at);
  if it.status = 'published' then perform private.must_be_ready(it.id); end if;
  return it.id;
end $$;

-- To choose that moment, a browser has to look into the video itself, and Google asks a page for a key before
-- it allows that. This is a second key in the Vault, google_drive_page, and not the one the database uses:
-- Google takes it only from the address of our own site, and it opens nothing that isn't shared with everyone.
-- People who are signed in get it. Without it, they open the video from their own device.
create function private.video_key() returns text
language sql stable security definer set search_path = '' as $$
  select private.secret('google_drive_page') where (select auth.uid()) is not null
$$;
create function public.video_key() returns text
  language sql stable set search_path = '' as $$ select private.video_key() $$;

revoke execute on function private.video_key(), public.video_key() from public, anon, authenticated;
grant execute on function private.video_key(), public.video_key() to authenticated;
