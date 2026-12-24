insert into public.disciplines (id, name_en, name_id) values
  ('digital-imaging', 'Digital imaging', 'Digital imaging'),
  ('lighting', 'Lighting', 'Tata cahaya'),
  ('aerial', 'Aerial', 'Aerial'),
  ('copywriting', 'Copywriting', 'Copywriting');

-- Someone may do all of them. The trigger already keeps each one real and only once.
alter table public.profiles
  drop constraint profiles_disciplines_check,
  add constraint profiles_disciplines_check check (array_position(disciplines, null) is null);
