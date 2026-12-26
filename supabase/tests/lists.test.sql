-- Tries to change the lists without being allowed to, and to lose something while tidying. Run with `npx supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(107);

-- ---------- A small house ----------

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'admin@test.local', '{"full_name": "Ayu Admin"}'),
  ('00000000-0000-4000-8000-00000000000c', 'reviewer@test.local', '{"full_name": "Raka Reviewer"}'),
  ('00000000-0000-4000-8000-000000000001', 'kira@test.local', '{"full_name": "Kira"}'),
  ('00000000-0000-4000-8000-000000000002', 'huda@test.local', '{"full_name": "Huda"}');
update members set role = 'admin' where id::text like '%0a';
update members set role = 'reviewer' where id::text like '%0c';
update settings set people_open = true;

create schema tests;
create function tests.who(whom text) returns uuid language sql as $$
  select ('00000000-0000-4000-8000-00000000000' ||
    case whom when 'admin' then 'a' when 'reviewer' then 'c' when 'kira' then '1' when 'huda' then '2' end)::uuid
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

insert into storage.objects (bucket_id, name)
  select 'portraits', p.id || '/00000000-0000-4000-9000-000000000001/' || f from profiles p, unnest(array['photo', 'relief']) f;
update profiles set username = right(id::text, 1) || '-someone', intro = 'Hello.', disciplines = '{photography,sound}', batch = '7',
  portrait = '00000000-0000-4000-9000-000000000001', status = 'approved';
insert into posts (id, author, address, disciplines, caption, client, gear, software, status, published_at) values
  ('00000000-0000-4000-a000-000000000001', tests.who('kira'), 'one', '{photography}', 'With my sony a7 iv.', 'kopi kita',
    '{Tripod,sony a7 iv,Sony A7IV}', '{Lightroom}', 'published', now()),
  ('00000000-0000-4000-a000-000000000002', tests.who('huda'), 'two', '{sound}', null, 'Kopi Kita', '{Sony A7IV}', '{lightroom}', 'published', now()),
  ('00000000-0000-4000-a000-000000000003', tests.who('huda'), null, '{sound}', null, 'kopi kita', '{sony a7 iv,Secret camera}', '{}', 'draft', null);
create function tests.post(n int) returns posts language sql security definer as $$
  select * from public.posts where id = ('00000000-0000-4000-a000-00000000000' || n)::uuid
$$;
create function tests.changed() returns boolean language sql security definer as $$ select changed_at is not null from private.site $$;
create function tests.settle() returns void language sql security definer as $$ update private.site set changed_at = null $$;
select tests.settle();

-- ---------- Visitors and people with their own page ----------

select tests.become();
select isnt_empty('select offered, short_en from disciplines', 'visitors read the disciplines');
select throws_ok($$select add_discipline('Magic', 'Sulap', null, null)$$, '42501', null, 'visitors can''t add one');
select throws_ok($$select rename_discipline('sound', 'Magic', 'Sulap', null, null)$$, '42501', null, 'or rename one');
select throws_ok($$select offer_discipline('sound', false)$$, '42501', null, 'or stop one');
select throws_ok($$select * from names_in_use('gear')$$, '42501', null, 'or read all names');
select throws_ok($$select join_names('gear', '{Sony A7IV}', 'x')$$, '42501', null, 'or join names');
select throws_ok($$select suggest_names('gear', '{Sony A7IV}', false)$$, '42501', null, 'or hush one');
select throws_ok('select * from tidied', '42501', null, 'they never see what was tidied');
select throws_ok('select * from unsuggested', '42501', null, 'or what is not suggested');

select tests.become('kira');
select throws_ok($$select add_discipline('Magic', 'Sulap', null, null)$$, '42501', 'not_allowed', 'people can''t add a discipline');
select throws_ok($$select rename_discipline('sound', 'Magic', 'Sulap', null, null)$$, '42501', 'not_allowed', 'or rename one');
select throws_ok($$select offer_discipline('sound', false)$$, '42501', 'not_allowed', 'or stop one');
select throws_ok($$select * from names_in_use('gear')$$, '42501', 'not_allowed', 'or read all names');
select throws_ok($$select join_names('gear', '{Sony A7IV}', 'x')$$, '42501', 'not_allowed', 'or change other people''s posts');
select throws_ok($$select suggest_names('gear', '{Sony A7IV}', false)$$, '42501', 'not_allowed', 'or hush a name');
select throws_ok($$insert into disciplines (id, name_en, name_id) values ('magic', 'Magic', 'Sulap')$$, '42501', null, 'or write into the list');
select throws_ok($$update disciplines set offered = false$$, '42501', null, 'or change it');
select throws_ok($$delete from disciplines$$, '42501', null, 'or empty it');
select throws_ok($$insert into tidied (kind, what) values ('gear', 'joined')$$, '42501', null, 'or write history');
select throws_ok('select * from unsuggested', '42501', null, 'or read what is not suggested');
select throws_ok($$select private.note_tidied('gear', 'joined', null, null)$$, '42501', null, 'or call the inner functions');
select throws_ok($$select private.must_be_offered('{sound}', null)$$, '42501', null, 'any of them');
select is_empty('select * from tidied', 'they don''t see what was tidied');

-- ---------- Disciplines ----------

select tests.become('reviewer');
select throws_ok($$select add_discipline(' ', 'Sulap', null, null)$$, 'P0001', 'name_missing', 'a discipline needs both names');
select throws_ok($$select add_discipline('Magic', null, null, null)$$, 'P0001', 'name_missing', 'also the Indonesian one');
select throws_ok($$select add_discipline(repeat('x', 41), 'Sulap', null, null)$$, 'P0001', 'too_long', 'that fit');
select throws_ok($$select add_discipline('Magic', 'Sulap', repeat('x', 15), null)$$, 'P0001', 'too_long', 'also on a card');
select throws_ok($$select add_discipline(' photography', 'Sulap', null, null)$$, 'P0001', 'name_taken', 'and that nothing else has');
select throws_ok($$select add_discipline('Magic', 'SUARA', null, null)$$, 'P0001', 'name_taken', 'in neither language');
select is(add_discipline(' 3D   design ', 'Desain 3D', '3D', ''), '3d-design', 'reviewers can add one');
select is((select (name_en, name_id, short_en, short_id, offered, place)::text from disciplines where id = '3d-design'),
  '("3D design","Desain 3D",3D,,t,14)', 'it is tidy, offered, and after the others');
select is((select id from disciplines order by place desc limit 1), 'other', '"Other" stays last');
select ok(not tests.changed(), 'visitors don''t see a new one yet, so nothing is built');

select throws_ok($$select rename_discipline('video', 'Sound', 'Film', null, null)$$, 'P0001', 'name_taken', 'a new name has to be free');
select throws_ok($$select rename_discipline('nothing', 'Film', 'Film', null, null)$$, 'P0001', 'not_now', 'only what exists can be renamed');
select lives_ok($$select rename_discipline('video', 'Film', 'Film', null, null)$$, 'reviewers can rename one');
select ok(tests.changed(), 'and the website is built again');
select throws_ok($$select rename_discipline('video', 'Film', ' Film ', '', null)$$, 'P0001', 'not_now', 'the same name again is nothing new');
select is(add_discipline('Video', 'Video', null, null), 'video-2', 'an old address is never used again');

select lives_ok($$select offer_discipline('sound', false)$$, 'reviewers can stop one');
select throws_ok($$select offer_discipline('sound', false)$$, 'P0001', 'not_now', 'only once');
select throws_ok($$select offer_discipline('sound', null)$$, 'P0001', 'not_now', 'and not half');
select tests.become('huda');
select lives_ok($$update profiles set intro = 'Hi.' where id = tests.who('huda')$$, 'whoever has it keeps it');
select is((select disciplines from profiles where id = tests.who('huda')), '{photography,sound}', 'on their page');
select lives_ok($$select save_post('00000000-0000-4000-a000-000000000003', '{sound}'::text[], null, 'id', null, '{Mic}', '{}', '[]')$$, 'and on their posts');
select throws_ok($$select save_post(null, '{sound}'::text[], null, 'id', null, '{}', '{}', '[]')$$, 'P0001', 'not_offered', 'a new post can''t have it');
select throws_ok($$select save_post(null, '{magic}'::text[], null, 'id', null, '{}', '{}', '[]')$$, 'P0001', 'unknown_discipline', 'or something that never was');
select lives_ok($$select save_post(null, '{3d-design}'::text[], null, 'id', null, '{}', '{}', '[]')$$, 'the new one is there for everyone');
select lives_ok($$update profiles set disciplines = '{photography}' where id = tests.who('huda')$$, 'letting go of it is fine');
select throws_ok($$update profiles set disciplines = '{photography,sound}' where id = tests.who('huda')$$, 'P0001', 'not_offered', 'but then it is gone');
select throws_ok($$update profiles set disciplines = '{photography,photography}' where id = tests.who('huda')$$, 'P0001', 'unknown_discipline', 'nothing counts twice');
select throws_ok($$update profiles set disciplines = '{magic}' where id = tests.who('huda')$$, 'P0001', 'unknown_discipline', 'or is made up');
select tests.become('admin');
select lives_ok($$select offer_discipline('sound', true)$$, 'admins can offer it again');
select tests.become('huda');
select lives_ok($$update profiles set disciplines = '{photography,sound}' where id = tests.who('huda')$$, 'and then it can be chosen');
select tests.become('admin');
select lives_ok($$select offer_discipline(id, false) from disciplines where id <> 'other'$$, 'nearly all can be stopped');
select throws_ok($$select offer_discipline('other', false)$$, 'P0001', 'last_one', 'but one always stays');

-- ---------- Gear, software and clients ----------

reset role;
update posts set client = 'kopi kita', gear = '{sony a7 iv,Secret camera}' where id = (tests.post(3)).id;
update posts set changed_at = '2026-01-01';
select tests.settle();
select tests.become('reviewer');
select results_eq($$select name, cardinality(posts) from names_in_use('gear')$$,
  $$values ('sony a7 iv', 1), ('Sony A7IV', 2), ('Tripod', 1)$$, 'every spelling, without anything from a draft');
select results_eq($$select name from names_in_use('client')$$, $$values ('kopi kita'), ('Kopi Kita')$$, 'also of clients');
select is_empty($$select * from names_in_use('caption')$$, 'and of nothing else');

select throws_ok($$select join_names('gear', '{sony a7 iv}', ' ')$$, 'P0001', 'name_missing', 'joining needs a name');
select throws_ok($$select join_names('gear', '{sony a7 iv}', repeat('x', 61))$$, 'P0001', 'too_long', 'that fits');
select throws_ok($$select join_names('gear', '{Secret camera}', 'Found you')$$, 'P0001', 'not_now', 'what is only in a draft can''t be found this way');
select throws_ok($$select join_names('gear', '{Sony A7IV}', 'Sony A7IV')$$, 'P0001', 'not_now', 'a name can''t become itself');
select throws_ok($$select join_names('caption', '{Hello}', 'x')$$, 'P0001', 'not_now', 'captions can''t be changed');
select throws_ok($$select join_names('gear', null, 'x')$$, 'P0001', 'not_now', 'nothing stays nothing');
select throws_ok($$select join_names(null, '{Sony A7IV}', 'x')$$, 'P0001', 'not_now', 'of any kind');
select lives_ok($$select join_names('gear', '{sony a7 iv,Sony A7IV}', ' Sony  A7IV')$$, 'reviewers can join two spellings');
select is((tests.post(1)).gear, '{Tripod,Sony A7IV}', 'one name is left, in its place');
select is((tests.post(1)).caption, 'With my sony a7 iv.', 'the caption stays as it was written');
select is((tests.post(1)).software, '{Lightroom}', 'and so does everything else');
select is((tests.post(2)).changed_at, '2026-01-01'::timestamptz, 'a post that was right already isn''t touched');
select is((tests.post(3)).gear, '{Sony A7IV,Secret camera}', 'a draft follows along');
select ok(tests.changed(), 'and the website is built again');
select lives_ok($$select join_names('client', '{kopi kita}', 'Kopi Kita')$$, 'clients can be joined too');
select is((tests.post(1)).client, 'Kopi Kita', 'in every post');
select lives_ok($$select join_names('software', '{Lightroom,lightroom}', 'Adobe Lightroom')$$, 'a name can become a new one');
select is((tests.post(2)).software, '{Adobe Lightroom}', 'for everyone');

select is((select string_agg(name, ',') from common_kit() where kind = 'gear'), 'Sony A7IV,Tripod', 'names are suggested');
select throws_ok($$select suggest_names('gear', '{Secret camera}', false)$$, 'P0001', 'not_now', 'and a draft stays secret');
select lives_ok($$select suggest_names('gear', '{Tripod}', false)$$, 'reviewers can hush a name');
select throws_ok($$select suggest_names('gear', '{Tripod}', false)$$, 'P0001', 'not_now', 'only once');
select is((select string_agg(name, ',') from common_kit() where kind = 'gear'), 'Sony A7IV', 'and nobody is offered it');
select is((select suggested from names_in_use('gear') where name = 'Tripod'), false, 'reviewers see that');
select is((tests.post(1)).gear, '{Tripod,Sony A7IV}', 'posts keep it');
select lives_ok($$select suggest_names('gear', '{Tripod}', true)$$, 'and it can come back');
select throws_ok($$select suggest_names('gear', '{Tripod}', true)$$, 'P0001', 'not_now', 'also only once');

-- Clients are suggested too, but nobody hears about one that visitors can't see.
reset role;
update posts set client = 'Secret client' where id = (tests.post(3)).id;
select tests.become('kira');
select results_eq($$select name from common_kit() where kind = 'client'$$, $$values ('Kopi Kita')$$, 'a client is suggested, without anything from a draft');
select tests.become('huda');
select is((select client from posts where id = (tests.post(3)).id), 'Secret client', 'which only its author reads');
reset role;
update posts set client = 'KOPI KITA' where id = (tests.post(2)).id;
insert into posts (id, author, address, disciplines, client, gear, status, published_at) values
  ('00000000-0000-4000-a000-000000000004', tests.who('kira'), 'four', '{sound}', 'Kopi Kita', '{Mic}', 'published', now()),
  ('00000000-0000-4000-a000-000000000005', tests.who('huda'), 'five', '{sound}', 'Another, Inc.', '{Mic}', 'published', now());
select tests.become('kira');
select results_eq($$select name from common_kit() where kind = 'client'$$, $$values ('Kopi Kita'), ('Another, Inc.')$$, 'the most used first, in the spelling that most posts have');
reset role;
update posts set hidden = 'The client asked for it.' where id = (tests.post(5)).id;
select tests.become('kira');
select results_eq($$select name from common_kit() where kind = 'client'$$, $$values ('Kopi Kita')$$, 'not from a post that an admin hid');
reset role;
update posts set hidden = null where id = (tests.post(5)).id;
update profiles set status = 'offline' where id = tests.who('huda');
select tests.become('kira');
select results_eq($$select name from common_kit() where kind = 'client'$$, $$values ('Kopi Kita')$$, 'or from a page that is offline');
reset role;
update profiles set status = 'approved' where id = tests.who('huda');
select tests.become();
select throws_ok('select * from common_kit()', '42501', null, 'visitors can''t ask for the list');
select tests.become('kira');
select throws_ok($$select suggest_names('client', '{Kopi Kita}', false)$$, '42501', 'not_allowed', 'people can''t hush a client');
select tests.become('reviewer');
select throws_ok($$select suggest_names('client', '{Secret client}', false)$$, 'P0001', 'not_now', 'reviewers can''t find one in a draft');
select lives_ok($$select suggest_names('client', '{Kopi Kita}', false)$$, 'but can hush one');
select results_eq($$select name from common_kit() where kind = 'client'$$, $$values ('Another, Inc.')$$, 'and nobody is offered it, in any spelling');
select is((tests.post(1)).client, 'Kopi Kita', 'posts keep it');
select is((select before from tidied where kind = 'client' and what = 'not suggested'), '{Kopi Kita}', 'and it is written down');
select lives_ok($$select suggest_names('client', '{Kopi Kita}', true)$$, 'it can come back');
select throws_ok($$select suggest_names('caption', '{Hello}', false)$$, 'P0001', 'not_now', 'and nothing else can be hushed');
select is((select count(*) from common_kit() where kind = 'client'), 2::bigint, 'so both are offered again');

-- ---------- What is written down ----------

select is((select (kind, what, before, after, actor)::text from tidied where kind = 'gear' and what = 'joined'),
  (row('gear', 'joined', '{"sony a7 iv"}'::text[], '{"Sony A7IV"}'::text[], tests.who('reviewer')))::text, 'the history says what was joined, and by whom');
select is((select (before, after)::text from tidied where what = 'renamed'),
  (row('{Videography,Videografi}'::text[], '{Film,Film}'::text[]))::text, 'and what was renamed');
select is((select before from tidied where kind = 'gear' and what = 'not suggested'), '{Tripod}', 'and what was hushed, as it is written');
select throws_ok('delete from tidied', '42501', null, 'reviewers can''t erase it');
select throws_ok($$update disciplines set name_en = 'x'$$, '42501', null, 'or change the list without leaving a line');
select tests.become('kira');
select is_empty('select * from tidied', 'nobody else reads it');

select * from finish();
rollback;
