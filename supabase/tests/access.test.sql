-- Tries to break every rule about who may do what. Run with `npx supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(94);

-- ---------- A small house ----------

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'admin@test.local', '{"full_name": "  Ayu   Admin "}'),
  ('00000000-0000-4000-8000-00000000000b', 'admin2@test.local', '{"full_name": "Bima Admin"}'),
  ('00000000-0000-4000-8000-00000000000c', 'reviewer@test.local', '{"full_name": "Raka Reviewer"}'),
  ('00000000-0000-4000-8000-000000000001', 'kira@test.local', '{"full_name": "Kira"}'),
  ('00000000-0000-4000-8000-000000000002', 'huda@test.local', '{}');
update members set role = 'admin' where id::text like '%0a' or id::text like '%0b';
update members set role = 'reviewer' where id::text like '%0c';

create schema tests;
create function tests.who(whom text) returns uuid language sql as $$
  select ('00000000-0000-4000-8000-00000000000' ||
    case whom when 'admin' then 'a' when 'admin2' then 'b' when 'reviewer' then 'c' when 'kira' then '1' when 'huda' then '2' end)::uuid
$$;
-- From here on, act as this person. Without a name, act as a visitor.
create function tests.become(whom text default null) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    case when whom is null then '{"role": "anon"}'
      else json_build_object('sub', tests.who(whom), 'role', 'authenticated')::text end, true);
  perform set_config('role', case when whom is null then 'anon' else 'authenticated' end, true);
end $$;
grant usage on schema tests to anon, authenticated;
alter default privileges in schema tests grant execute on functions to public;

create function tests.folder(n int) returns uuid language sql as $$
  select ('00000000-0000-4000-9000-00000000000' || n)::uuid
$$;
create function tests.add_portrait(whom text, n int) returns void language sql as $$
  insert into storage.objects (bucket_id, name)
  select 'portraits', tests.who(whom) || '/' || tests.folder(n) || '/' || f from unnest(array['photo', 'relief']) f
$$;
create function tests.fill_in(whom text, address text, n int) returns void language sql as $$
  update profiles set username = address, name = initcap(address), intro = 'Hello there.',
    disciplines = '{photography}', portrait = tests.folder(n) where id = tests.who(whom)
$$;
create function tests.status(whom text) returns text language sql security definer as $$
  select status from public.profiles where id = tests.who(whom)
$$;
create function tests.role(whom text) returns text language sql security definer as $$
  select role from public.members where id = tests.who(whom)
$$;

-- ---------- Signing in ----------

select is((select name from profiles where id = tests.who('admin')), 'Ayu Admin', 'the first sign-in makes a page with the Google name');
select is((select name from profiles where id = tests.who('huda')), null, 'a missing Google name is fine');
select is(tests.role('kira'), 'contributor', 'everyone starts as a contributor');
select is(tests.status('kira'), 'draft', 'every page starts as a draft');

-- ---------- Visitors ----------

select tests.become();
select is_empty('select * from profiles', 'visitors see nobody who is not approved');
select throws_ok('select * from members', '42501', null, 'visitors can''t read who has which role');
select throws_ok('select * from events', '42501', null, 'visitors can''t read decisions');
select throws_ok('update profiles set name = ''x''', '42501', null, 'visitors can''t change a page');
select throws_ok('insert into profiles (id) values (gen_random_uuid())', '42501', null, 'visitors can''t add a page');
select throws_ok('select send_page()', '42501', null, 'visitors can''t send a page');
select throws_ok($$select approve_page(tests.who('kira'), '7')$$, '42501', null, 'visitors can''t approve');
select throws_ok($$select set_role(tests.who('kira'), 'admin')$$, '42501', null, 'visitors can''t give roles');
select throws_ok($$select tests.add_portrait('kira', 1)$$, '42501', null, 'visitors can''t store portraits');

-- ---------- A contributor and their own page ----------

select tests.become('kira');
select results_eq('select id from profiles', $$values (tests.who('kira'))$$, 'a contributor sees only their own unapproved page');
select results_eq('select id from members', $$values (tests.who('kira'))$$, 'a contributor sees only their own membership');
select is_empty('select * from events', 'a contributor can''t read decisions');
select throws_ok('select send_page()', '23514', null, 'an empty page can''t be sent');
select throws_ok($$update profiles set portrait = tests.folder(1) where id = tests.who('kira')$$, 'P0001', 'portrait_missing', 'a page can''t point to a portrait that isn''t there');
select lives_ok($$select tests.add_portrait('kira', 1)$$, 'a contributor can store their own portrait');
select throws_ok($$select tests.add_portrait('huda', 1)$$, '42501', null, 'but not in someone else''s folder');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('portraits', tests.who('kira') || '/holiday.jpg')$$, '42501', null, 'and nothing other than portraits');
select lives_ok($$select tests.fill_in('kira', 'kira', 1)$$, 'a contributor can fill in their own page');
select is((select username from profiles), 'kira', 'and it is saved');
select throws_ok($$update profiles set username = 'Kira Kira'$$, '23514', null, 'an address has only small letters, numbers and dashes');
select throws_ok($$update profiles set disciplines = '{magic}'$$, 'P0001', 'unknown_discipline', 'only disciplines from the list');
select throws_ok($$update profiles set disciplines = '{video,video}'$$, 'P0001', 'unknown_discipline', 'and each only once');
select lives_ok($$update profiles set disciplines = (select array_agg(id) from disciplines)$$, 'but someone may do all of them');
select throws_ok($$update profiles set intro = repeat('a', 161)$$, '23514', null, 'a bio stays short');
select lives_ok($$update members set lang = 'id'$$, 'a contributor can choose their language');

-- ---------- What a contributor must never be able to do ----------

select throws_ok($$update profiles set status = 'approved', batch = '7'$$, '42501', null, 'approve themselves directly');
select throws_ok($$update profiles set batch = 'home'$$, '42501', null, 'choose their own batch');
select throws_ok($$update members set role = 'admin'$$, '42501', null, 'change their own role');
select throws_ok($$update members set note = null$$, '42501', null, 'remove a reviewer''s note');
select throws_ok($$delete from profiles$$, '42501', null, 'delete a page');
select throws_ok($$insert into events (what) values ('approved')$$, '42501', null, 'write into the history');
select throws_ok($$update settings set people_open = true$$, '42501', null, 'open the house');
select throws_ok($$insert into disciplines values ('magic', 'Magic', 'Sulap')$$, '42501', null, 'add a discipline');
select throws_ok($$select private.note_down(tests.who('kira'), 'approved')$$, '42501', null, 'call the inner functions');
update profiles set name = 'Hacked' where id = tests.who('huda');
select is_empty($$select from profiles where name = 'Hacked'$$, 'edit someone else''s page');
select lives_ok('select send_page()', 'they can send their page');
select is(tests.status('kira'), 'waiting', 'and then it waits');
select throws_ok($$select approve_page(tests.who('kira'), '7')$$, '42501', 'not_allowed', 'approve themselves through the function');
select throws_ok($$select return_page(tests.who('kira'), 'x')$$, '42501', 'not_allowed', 'send pages back');
select throws_ok($$select set_batch(tests.who('kira'), '7')$$, '42501', 'not_allowed', 'set a batch');
select throws_ok($$select set_role(tests.who('kira'), 'admin')$$, '42501', 'not_allowed', 'make themselves admin');
select throws_ok($$select set_offline(tests.who('kira'), true)$$, '42501', 'not_allowed', 'take a page offline, even their own');
select throws_ok('select delete_account()', '42501', 'not_allowed', 'delete their account by themselves');

-- ---------- Reviewers ----------

select tests.become('reviewer');
select is((select count(*) from profiles), 5::bigint, 'a reviewer sees everyone');
select throws_ok($$select return_page(tests.who('kira'), ' ')$$, 'P0001', 'note_missing', 'sending back needs a few words');
select lives_ok($$select return_page(tests.who('kira'), 'A clearer photo, please.')$$, 'a reviewer can send a page back');
select throws_ok($$select approve_page(tests.who('kira'), '7')$$, 'P0001', 'not_now', 'a page that isn''t waiting can''t be approved');
select tests.become('kira');
select is((select note from members), 'A clearer photo, please.', 'the person reads what to change');
select send_page();

-- ---------- Names that aren't proper ones ----------

select throws_ok($$select refuse_name(tests.who('kira'), 'Kira')$$, '42501', 'not_allowed', 'nobody turns down a name without being a reviewer');
select throws_ok($$update members set refused_name = null$$, '42501', null, 'or changes what was turned down');
select tests.become();
select throws_ok($$select refuse_name(tests.who('kira'), 'Kira')$$, '42501', null, 'visitors can''t either');
select tests.become('reviewer');
select throws_ok($$select refuse_name(tests.who('kira'), 'Another')$$, 'P0001', 'not_now', 'a name that changed in the meantime isn''t turned down');
select is(tests.status('kira'), 'waiting', 'and the page still waits');
select lives_ok($$select refuse_name(tests.who('kira'), 'Kira')$$, 'a reviewer can turn down a name');
select is(tests.status('kira'), 'returned', 'and the page goes back');
select tests.become('kira');
select is((select refused_name from members), 'Kira', 'the person knows which name it was');
select is((select note from members), null, 'and an older note is gone');
select throws_ok('select send_page()', 'P0001', 'name_refused', 'the same name can''t be sent in again');
update profiles set name = 'K.I  r_a!' where id = tests.who('kira');
select throws_ok('select send_page()', 'P0001', 'name_refused', 'nor in another spelling');
update profiles set name = 'Kira Gavrila' where id = tests.who('kira');
select lives_ok('select send_page()', 'a proper name can');
select tests.become('huda');
select is_empty($$select refused_name from members where id = tests.who('kira')$$, 'nobody else hears about it');
select tests.become('reviewer');
select is((select detail from events where person = tests.who('kira') and what = 'name refused'), 'Kira', 'it is in the history');
select throws_ok($$select approve_page(tests.who('kira'), 'PKL')$$, '23514', null, 'a batch is a number, home or friend, never a position');
select lives_ok($$select approve_page(tests.who('kira'), '7')$$, 'a reviewer can approve someone');
select is((select refused_name from members where id = tests.who('kira')), null, 'the old name is forgotten then');
select throws_ok($$select refuse_name(tests.who('kira'), 'Kira Gavrila')$$, 'P0001', 'not_now', 'and the door is closed for this');
select throws_ok($$select set_role(tests.who('reviewer'), 'admin')$$, '42501', 'not_yourself', 'a reviewer can''t change their own role');
select throws_ok($$select set_role(tests.who('kira'), 'admin')$$, '42501', 'admins_only', 'a reviewer can''t make an admin');
select throws_ok($$select set_role(tests.who('admin'), 'contributor')$$, '42501', 'admins_only', 'a reviewer can''t remove an admin');
select lives_ok($$select set_role(tests.who('huda'), 'reviewer')$$, 'a reviewer can make someone a reviewer');
select tests.add_portrait('reviewer', 2);
select tests.fill_in('reviewer', 'raka', 2);
select send_page();
select throws_ok($$select approve_page(tests.who('reviewer'), 'home')$$, '42501', 'not_yourself', 'a reviewer can''t approve their own page');

-- ---------- An approved page ----------

select tests.become('kira');
select throws_ok($$update profiles set username = 'other' where id = tests.who('kira')$$, 'P0001', 'username_fixed', 'the address is fixed after approval');
select throws_ok($$update profiles set intro = '' where id = tests.who('kira')$$, '23514', null, 'an approved page stays complete');
select lives_ok($$update profiles set intro = 'New words.' where id = tests.who('kira')$$, 'but its words can change without a second check');
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where bucket_id = 'portraits';
select is((select count(*) from storage.objects where bucket_id = 'portraits'), 2::bigint, 'a portrait that is in use can''t be removed');
select tests.become();
select is_empty('select * from profiles', 'approved people stay hidden while the house is closed');
select is_empty($$select from storage.objects where bucket_id = 'portraits'$$, 'and so do their portraits');
reset role;
update settings set people_open = true;
select tests.become();
select results_eq('select username from profiles', $$values ('kira')$$, 'once it opens, visitors see exactly the approved people');
select is((select count(*) from storage.objects where bucket_id = 'portraits'), 2::bigint, 'and their portraits');
select tests.become('reviewer');
select lives_ok($$select set_offline(tests.who('kira'), true)$$, 'a reviewer can take someone''s page offline');
select tests.become();
select is_empty('select * from profiles', 'and then visitors no longer see it');

-- ---------- Admins ----------

select tests.become('admin');
select tests.add_portrait('admin', 3);
select tests.fill_in('admin', 'ayu', 3);
select send_page();
select lives_ok($$select approve_page(tests.who('admin'), 'home')$$, 'an admin may approve their own page');
select lives_ok($$select set_batch(tests.who('kira'), 'friend')$$, 'someone who left the internal team becomes a friend');
select throws_ok($$select set_batch(tests.who('kira'), 'former')$$, '23514', null, 'no other word gets in');
select throws_ok($$select set_role(tests.who('admin'), 'contributor')$$, '42501', 'not_yourself', 'an admin can''t change their own role');
select lives_ok($$select set_role(tests.who('admin2'), 'contributor')$$, 'an admin can change another admin''s');
select throws_ok('select delete_account()', 'P0001', 'last_admin', 'the last admin can''t leave');
select tests.become('huda');
select lives_ok('select delete_account()', 'a reviewer can delete their own account');
reset role;
select is_empty($$select from auth.users where id = tests.who('huda')$$, 'and it is gone');
select ok(not exists (
  select from information_schema.columns where table_schema = 'public'
  and column_name ~* 'smile|score|rank|position|seniority|title'
), 'no table holds anything that could rank people');

select * from finish();
rollback;
