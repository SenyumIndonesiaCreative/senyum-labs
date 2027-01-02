-- Tries to see or get a certificate that belongs to someone else. Run with `npx supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(45);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'admin@test.local', '{"full_name": "Ayu Admin"}'),
  ('00000000-0000-4000-8000-00000000000c', 'reviewer@test.local', '{"full_name": "Raka Reviewer"}'),
  ('00000000-0000-4000-8000-000000000001', 'kira@test.local', '{"full_name": "Kira"}'),
  ('00000000-0000-4000-8000-000000000002', 'huda@test.local', '{"full_name": "Huda"}'),
  ('00000000-0000-4000-8000-000000000003', 'nia@test.local', '{"full_name": "Nia"}');
update members set role = 'admin' where id::text like '%0a';
update members set role = 'reviewer' where id::text like '%0c';
update settings set people_open = true;
insert into storage.objects (bucket_id, name)
  select 'portraits', p.id || '/00000000-0000-4000-9000-000000000001/' || f from profiles p, unnest(array['photo', 'relief']) f;
update profiles set username = right(id::text, 1) || '-someone', intro = 'Hello.', disciplines = '{photography}', batch = '7',
  portrait = '00000000-0000-4000-9000-000000000001', status = case when id::text like '%03' then 'waiting' else 'approved' end;

create schema tests;
create function tests.who(whom text) returns uuid language sql as $$
  select ('00000000-0000-4000-8000-00000000000' ||
    case whom when 'admin' then 'a' when 'reviewer' then 'c' when 'kira' then '1' when 'huda' then '2' when 'nia' then '3' end)::uuid
$$;
create function tests.become(whom text default null) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    case when whom is null then '{"role": "anon"}'
      else json_build_object('sub', tests.who(whom), 'role', 'authenticated')::text end, true);
  perform set_config('role', case when whom is null then 'anon' else 'authenticated' end, true);
end $$;
create function tests.file(name text) returns text language sql as $$ select rpad(name, 28, 'x') $$;
create function tests.give(whom text, name text) returns void language sql as $$
  select public.give_certificate(tests.who(whom), tests.file(name), 'https://drive.google.com/file/d/' || tests.file(name) || '/view')
$$;
grant usage on schema tests to anon, authenticated;
grant execute on all functions in schema tests to public;

-- Google, as the tests want it to answer. What isn't in here doesn't exist.
create table tests.google (file text primary key, status int not null default 200, body jsonb);
insert into tests.google values
  (tests.file('kira'), 200, '{"mimeType": "application/pdf", "hasThumbnail": true}'),
  (tests.file('huda'), 200, '{"mimeType": "image/png"}'),
  (tests.file('second'), 200, '{"mimeType": "application/pdf"}'),
  (tests.file('film'), 200, '{"mimeType": "video/mp4"}'),
  (tests.file('doc'), 200, '{"mimeType": "application/vnd.google-apps.document"}'),
  (tests.file('busy'), 500, null);
create or replace function private.ask_google(file text, resource_key text, out status int, out body jsonb)
language sql security definer set search_path = '' as $$
  select coalesce((select g.status from tests.google g where g.file = $1), 404), (select g.body from tests.google g where g.file = $1)
$$;
-- Seven posts on everyone's wall, which is what opens a certificate.
insert into posts (author, address, disciplines, gear, status, published_at)
  select p.id, 'work-' || n, '{photography}', '{Fujifilm X-T5}', 'published', now() from profiles p, generate_series(1, 7) n;
update private.site set changed_at = null;

-- ---------- Visitors and everyone else ----------

select tests.become();
select throws_ok('select * from certificates', '42501', null, 'visitors can''t read certificates');
select throws_ok($$select tests.give('kira', 'kira')$$, '42501', null, 'or give one');
select throws_ok('select take_certificate(gen_random_uuid())', '42501', null, 'or take one back');

select tests.become('kira');
select throws_ok($$select tests.give('kira', 'kira')$$, '42501', 'not_allowed', 'nobody gives themselves one');
select throws_ok($$select tests.give('huda', 'huda')$$, '42501', 'not_allowed', 'or someone else');
select throws_ok($$insert into certificates (person, file, original_url, kind) values (tests.who('kira'), tests.file('kira'), 'https://drive.google.com/x', 'other')$$,
  '42501', null, 'or writes one into the table');
select throws_ok($$select private.must_give(tests.who('kira'))$$, '42501', null, 'or calls the inner functions');

-- ---------- Giving ----------

select tests.become('reviewer');
select lives_ok($$select tests.give('kira', 'kira')$$, 'a reviewer gives one');
select lives_ok($$select tests.give('huda', 'huda')$$, 'a picture is fine too');
select is((select count(*) from certificates), 2::bigint, 'reviewers see them all');
select is((select kind from certificates where person = tests.who('kira')), 'other', 'and what Google said they are');
select throws_ok($$select tests.give('reviewer', 'second')$$, '42501', 'not_yourself', 'but never gives one to themselves');
select throws_ok($$select tests.give('huda', 'kira')$$, 'P0001', 'certificate_used', 'one file is for one person');
select throws_ok($$select tests.give('kira', 'kira')$$, 'P0001', 'certificate_used', 'and only once');
select throws_ok($$select tests.give('kira', 'gone')$$, 'P0001', 'certificate_closed', 'a file that isn''t shared is refused');
select throws_ok($$select tests.give('kira', 'film')$$, 'P0001', 'certificate_unfit', 'and a video');
select throws_ok($$select tests.give('kira', 'doc')$$, 'P0001', 'certificate_unfit', 'and a Google Doc');
select throws_ok($$select tests.give('kira', 'busy')$$, 'P0001', 'google_busy', 'Google can be too busy');
select throws_ok($$select give_certificate(tests.who('kira'), 'short', 'https://drive.google.com/x')$$, 'P0001', 'certificate_unfit', 'a wrong id is refused');
select throws_ok($$select give_certificate(tests.who('kira'), null, 'https://drive.google.com/x')$$, 'P0001', 'certificate_unfit', 'and none at all');
select throws_ok($$select give_certificate(tests.who('kira'), tests.file('second'), 'https://evil.example/x')$$, '23514', null, 'and another site');
select throws_ok($$select tests.give('nia', 'second')$$, 'P0001', 'not_now', 'someone at the door has to be welcomed first');
select throws_ok($$delete from certificates$$, '42501', null, 'nobody empties the table');

-- ---------- Who sees what ----------

select tests.become('kira');
select results_eq('select person from certificates', array[tests.who('kira')], 'people see only their own');
select is_empty($$select 1 from profiles p join certificates c on c.person = p.id where p.id = tests.who('huda')$$, 'also not through someone''s page');
select throws_ok($$select take_certificate((select id from certificates))$$, '42501', 'not_allowed', 'they can''t take it away');
select throws_ok($$update certificates set person = tests.who('huda')$$, '42501', null, 'or pass it on');
select is_empty($$select * from events where what like 'certificate%'$$, 'the history stays with the house');
select tests.become();
select throws_ok($$select profiles.id, certificates.id from profiles left join certificates on true$$, '42501', null, 'visitors don''t learn who has one');

-- ---------- Locked until the seventh post ----------

reset role;
update posts set status = 'draft' where author = tests.who('kira') and address = 'work-7';
select tests.become('kira');
select is_empty('select * from certificates', 'six posts and a draft are not enough');
reset role;
update posts set status = 'published', hidden = 'Not ours.' where author = tests.who('kira') and address = 'work-7';
select tests.become('kira');
select is_empty('select * from certificates', 'and neither is one that was taken down');
select is_empty($$select c.file from profiles p left join certificates c on c.person = p.id where c.file is not null$$, 'the link can''t be found through the page');
select tests.become('reviewer');
select is((select count(*) from certificates where person = tests.who('kira')), 1::bigint, 'reviewers see it already');
reset role;
update posts set hidden = null where author = tests.who('kira');
select tests.become('kira');
select is((select count(*) from certificates), 1::bigint, 'the seventh post opens it');
select tests.become();
select throws_ok($$select private.certificates_open(tests.who('kira'))$$, '42501', null, 'visitors can''t ask who has one open');

-- ---------- Away and back ----------

reset role;
update profiles set status = 'offline' where id = tests.who('kira');
-- That did change what visitors see. Nothing after it should.
update private.site set changed_at = null;
select tests.become('kira');
select is((select count(*) from certificates), 1::bigint, 'a resting page keeps its certificate');

-- ---------- Taking back ----------

select tests.become('admin');
select lives_ok($$select tests.give('admin', 'second')$$, 'an admin may give themselves one');
select lives_ok($$select take_certificate((select id from certificates where person = tests.who('kira')))$$, 'and take one back');
select throws_ok('select take_certificate(gen_random_uuid())', 'P0001', 'not_now', 'but not one that isn''t there');
select lives_ok($$select tests.give('kira', 'kira')$$, 'the file can be given again');
select is((select count(*) from events where person = tests.who('kira') and what like 'certificate%'), 3::bigint, 'every step is in the history');

reset role;
update members set role = 'reviewer' where id = tests.who('admin');
select tests.become('admin');
select throws_ok($$select take_certificate((select id from certificates where person = tests.who('admin')))$$, '42501', 'not_yourself', 'a reviewer doesn''t decide about their own');

reset role;
select is((select changed_at from private.site), null, 'none of this builds the site again');
delete from auth.users where id = tests.who('huda');
select is_empty($$select * from certificates where person = tests.who('huda')$$, 'it leaves with the account');
select is((select relrowsecurity from pg_class where oid = 'public.certificates'::regclass), true, 'the rules are on');

select * from finish();
rollback;
