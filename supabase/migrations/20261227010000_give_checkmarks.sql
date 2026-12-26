-- Reviewers and admins can give a checkmark without being asked.
--
-- Everything else stays: a reviewer only where they look after things and never to themselves,
-- and only for a discipline on an approved page with a post in it that visitors see.

create function private.give_checkmark(whose uuid, in_discipline text, words text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.must_look_after(whose, in_discipline);
  words := nullif(btrim(words), '');
  if not coalesce(private.shows_work(whose, in_discipline), false) then raise exception 'work_missing'; end if;
  -- The same place an answer goes, so the person can read the words. If they had asked, this answers them.
  insert into public.checkmark_requests as r (person, discipline, state, note, decided_at)
  values (whose, in_discipline, 'given', words, now())
  on conflict (person, discipline) do update
    set state = 'given', note = excluded.note, decided_at = excluded.decided_at
    where r.state <> 'given';
  if not found then raise exception 'not_now'; end if;
  insert into public.checkmarks (person, discipline) values (whose, in_discipline);
  perform private.note_checkmark(whose, 'checkmark given', in_discipline, words);
end $$;

create function public.give_checkmark(whose uuid, in_discipline text, words text) returns void
  language sql set search_path = '' as $$ select private.give_checkmark(whose, in_discipline, words) $$;

revoke execute on function
  private.give_checkmark(uuid, text, text), public.give_checkmark(uuid, text, text)
  from public, anon, authenticated;
grant execute on function
  private.give_checkmark(uuid, text, text), public.give_checkmark(uuid, text, text)
  to authenticated;
