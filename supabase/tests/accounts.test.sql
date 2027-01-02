-- Tries to delete accounts that should stay. Run with `npx supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(25);

-- Nova has two accounts: 1 is approved, 2 is still empty.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'admin@test.local', '{"full_name": "Ayu"}'),
  ('00000000-0000-4000-8000-00000000000b', 'admin2@test.local', '{"full_name": "Bima"}'),
  ('00000000-0000-4000-8000-00000000000c', 'reviewer@test.local', '{"full_name": "Raka"}'),
  ('00000000-0000-4000-8000-000000000001', 'nova@test.local', '{"full_name": "Nova"}'),
  ('00000000-0000-4000-8000-000000000002', 'nova2@test.local', '{"full_name": "Nova"}');
update members set role = 'admin' where id::text like '%0a' or id::text like '%0b';
update members set role = 'reviewer' where id::text like '%0c';

create schema tests;
create function tests.who(n text) returns uuid language sql as $$
  select ('00000000-0000-4000-8000-00000000000' || n)::uuid
$$;
create function tests.become(n text default null) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    case when n is null then '{"role": "anon"}'
      else json_build_object('sub', tests.who(n), 'role', 'authenticated')::text end, true);
  perform set_config('role', case when n is null then 'anon' else 'authenticated' end, true);
end $$;
grant usage on schema tests to anon, authenticated;

insert into storage.objects (bucket_id, name)
  select 'portraits', tests.who(n) || '/00000000-0000-4000-9000-000000000001/' || f
  from unnest(array['1', '2']) n, unnest(array['photo', 'relief']) f;
update profiles set username = 'nova', intro = 'Hello.', disciplines = '{photography}', batch = '7',
  portrait = '00000000-0000-4000-9000-000000000001', status = 'approved' where id = tests.who('1');
insert into posts (author, address, disciplines, client, gear, software, status, published_at)
  values (tests.who('1'), 'one', '{photography}', 'Kopi Kita', '{Sony A7IV}', '{Lightroom}', 'published', now());
insert into certificates (person, file, original_url, kind)
  values (tests.who('1'), 'abcdefghijklmnopqrstuvwxyz', 'https://drive.google.com/file/d/abcdefghijklmnopqrstuvwxyz/view', 'photo');

select tests.become();
select throws_ok($$select delete_person(tests.who('2'), 'draft')$$, '42501', null, 'visitors can''t delete anyone');
select tests.become('1');
select throws_ok($$select delete_person(tests.who('2'), 'draft')$$, '42501', 'admins_only', 'contributors can''t, also not their own double');
select throws_ok($$select delete_person(tests.who('1'), 'approved')$$, '42501', 'admins_only', 'and not themselves');
select tests.become('c');
select throws_ok($$select delete_person(tests.who('2'), 'draft')$$, '42501', 'admins_only', 'reviewers can''t either');
select throws_ok($$select private.delete_person(tests.who('2'), 'draft')$$, '42501', 'admins_only', 'also not behind the door');
select throws_ok('delete from profiles', '42501', null, 'nobody deletes a page directly');
select is(private.left_behind('00000000-0000-4000-8000-000000000009/x/photo'), false, 'reviewers don''t clear away portraits');

select tests.become('a');
select throws_ok('delete from profiles', '42501', null, 'not even an admin');
select throws_ok($$select delete_person(tests.who('a'), 'draft')$$, '42501', 'not_yourself', 'admins don''t delete themselves here');
select throws_ok($$select delete_person(tests.who('b'), 'draft')$$, 'P0001', 'not_now', 'an admin has to lose the role first');
select throws_ok($$select delete_person(tests.who('1'), 'draft')$$, 'P0001', 'not_now', 'the approved page isn''t taken for the empty one');
select throws_ok($$select delete_person(tests.who('2'), null)$$, 'P0001', 'not_now', 'the status has to be said');
select throws_ok($$select delete_person(tests.who('9'), 'draft')$$, 'P0001', 'not_now', 'nobody is there');
select is(private.left_behind(tests.who('1') || '/x/photo'), false, 'portraits of people who are here stay out of reach');

select lives_ok($$select delete_person(tests.who('2'), 'draft')$$, 'an admin deletes the double that is still writing');
select is((select count(*) from profiles where name = 'Nova'), 1::bigint, 'one Nova is left');
select is((select count(*) from posts where author = tests.who('1')), 1::bigint, 'with their work');
select is((select count(*) from storage.objects where name like tests.who('2') || '/%'), 2::bigint,
  'the admin can find the portrait that was left behind');
reset role;
select is_empty($$select from auth.users where id = tests.who('2')$$, 'the account is gone, not only the page');

select tests.become('1');
select is((select count(*) from storage.objects where name like tests.who('2') || '/%'), 0::bigint, 'nobody else can find it');

select tests.become('a');
select lives_ok($$select delete_person(tests.who('1'), 'approved')$$, 'an approved account can go too');
reset role;
select is_empty($$select from posts where author = tests.who('1')$$, 'and its posts go with it');
select is_empty($$select from certificates where person = tests.who('1')$$, 'and its certificates');

-- The browser may stay signed in for a while after the account is gone.
select tests.become('1');
select is_empty('select * from members', 'whoever was deleted finds nothing any more');
select throws_ok('select send_page()', 'P0001', 'not_now', 'and can''t send anything in');

select * from finish();
rollback;
