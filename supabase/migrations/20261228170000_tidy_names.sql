-- People's names get tidy capitals, however they were typed: "fauzy" and "SALMAN" become "Fauzy" and "Salman".

create function private.lift(word text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  done text := '';
  letter text;
begin
  foreach letter in array regexp_split_to_array(lower(word), '') loop
    -- After a dash or a dot a new part begins: Al-Farisi, M.Rizky. An apostrophe is part of the
    -- word, as in Nur'aini and A'yun, except in O'Neil and D'Angelo.
    if done = '' or done ~ '[-.(/]$' or done ~ '(^|[-.(/])[OD][''’]$' then
      letter := upper(letter);
    end if;
    done := done || letter;
  end loop;
  return done;
end $$;

-- Only words that are clearly typed in a hurry change. "McDonald", "AqilaF" and the initials in "DPT" stay.
-- The site does the same while someone writes (app/lib/names.ts), and a test holds the two together.
create function private.tidy_name(name text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  clean text := btrim(regexp_replace(name, '\s+', ' ', 'g'));
  -- Next to a word in ordinary letters, a short one in capitals was meant that way: AA Gym.
  shouted boolean := clean = upper(clean);
  word text;
  done text[] := '{}';
begin
  if clean is null or clean = '' then return null; end if;
  foreach word in array string_to_array(clean, ' ') loop
    done := done || case
      when word not in (lower(word), upper(word)) then
        -- Caps lock was on: fAUZY.
        case when length(word) > 2 and left(word, 1) = lower(left(word, 1)) and left(word, 1) <> upper(left(word, 1))
            and substr(word, 2) !~ '[^[:alpha:]]' and substr(word, 2) = upper(substr(word, 2))
          then private.lift(word) else word end
      when done <> '{}' and lower(word) in ('bin', 'binti', 'van', 'von', 'der', 'den', 'de') then lower(word)
      when done <> '{}' and lower(word) in ('ii', 'iii', 'iv') then upper(word)
      when word = lower(word) then private.lift(word)
      when length(word) <= 3 and (not shouted or word !~ '[AEIOUY]') then word
      else private.lift(word)
    end;
  end loop;
  return array_to_string(done, ' ');
end $$;

create or replace function private.welcome() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name) values (
    new.id,
    private.tidy_name(left(btrim(regexp_replace(
      coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), '\s+', ' ', 'g'
    )), 60))
  );
  insert into public.members (id) values (new.id);
  return new;
end $$;

create or replace function private.check_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.name := private.tidy_name(new.name);
  new.intro := nullif(btrim(regexp_replace(new.intro, '\s+', ' ', 'g')), '');
  new.updated_at := now();
  if new.username is distinct from old.username and old.status in ('approved', 'offline') then
    raise exception 'username_fixed';
  end if;
  if exists (select from unnest(new.disciplines) d group by d having count(*) > 1) then
    raise exception 'unknown_discipline';
  end if;
  perform private.must_be_offered(new.disciplines, old.disciplines);
  if new.portrait is distinct from old.portrait and new.portrait is not null
    and private.portrait_files(new.id, new.portrait) <> 2 then
    raise exception 'portrait_missing';
  end if;
  return new;
end $$;

-- The names that are here already.
update public.profiles set name = private.tidy_name(name) where name is distinct from private.tidy_name(name);
