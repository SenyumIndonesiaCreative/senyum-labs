-- Names are tidied by the database, whichever way they come in. Run with `npx supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(4);

create temp table names (typed text, tidy text);
-- tests/names.test.ts reads these too, so the site and the database agree.
insert into names values
  ('fauzy febriansyah', 'Fauzy Febriansyah'),
  ('MUHAMMAD SALMAN NURWAHID', 'Muhammad Salman Nurwahid'),
  ('  kira   gavrila ', 'Kira Gavrila'),
  ('Raka MAHENDRA', 'Raka Mahendra'),
  ('fauzy Febriansyah', 'Fauzy Febriansyah'),
  ('fAUZY', 'Fauzy'),
  ('EKA', 'Eka'),
  ('TRI SRI AYU', 'Tri Sri Ayu'),
  ('DPT', 'DPT'),
  ('DPT - Admin', 'DPT - Admin'),
  ('AA Gym', 'AA Gym'),
  ('AqilaF Daffa', 'AqilaF Daffa'),
  ('Sam McDonald', 'Sam McDonald'),
  ('m. rizky', 'M. Rizky'),
  ('m.rizky', 'M.Rizky'),
  ('M. RIZKY', 'M. Rizky'),
  ('siti nur''aini', 'Siti Nur''aini'),
  ('QURROTA A''YUN', 'Qurrota A''yun'),
  ('shane o’neil', 'Shane O’Neil'),
  ('salman al-farisi', 'Salman Al-Farisi'),
  ('AHMAD BIN ALI', 'Ahmad bin Ali'),
  ('siti binti umar', 'Siti binti Umar'),
  ('Ahmad Bin Ali', 'Ahmad Bin Ali'),
  ('budi santoso iii', 'Budi Santoso III'),
  ('zoë élan', 'Zoë Élan'),
  ('李小龍', '李小龍');

select is_empty(
  'select typed, private.tidy_name(typed), tidy from names where private.tidy_name(typed) is distinct from tidy',
  'names get tidy capitals, and what was meant stays');
select is_empty(
  'select tidy from names where private.tidy_name(tidy) is distinct from tidy', 'a tidy name never changes again');

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-000000000001', 'one@test.local', '{"full_name": "fauzy  FEBRIANSYAH"}');
select is((select name from profiles where id::text like '%001'), 'Fauzy Febriansyah', 'also the name from Google');

-- Straight to the database, past the site.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-000000000001", "role": "authenticated"}', true);
set local role authenticated;
update profiles set name = 'SALMAN nurwahid' where id = '00000000-0000-4000-8000-000000000001';
select is((select name from profiles), 'Salman Nurwahid', 'nobody can get around it');

select * from finish();
rollback;
