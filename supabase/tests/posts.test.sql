-- Tries to break every rule about people's work. Run with `npx supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(106);

-- ---------- A small house ----------

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'admin@test.local', '{"full_name": "Ayu Admin"}'),
  ('00000000-0000-4000-8000-00000000000c', 'reviewer@test.local', '{"full_name": "Raka Reviewer"}'),
  ('00000000-0000-4000-8000-000000000001', 'kira@test.local', '{"full_name": "Kira"}'),
  ('00000000-0000-4000-8000-000000000002', 'huda@test.local', '{"full_name": "Huda"}');
update members set role = 'admin' where id::text like '%0a';
update members set role = 'reviewer' where id::text like '%0c';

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

-- Kira is approved. Huda is still writing.
insert into storage.objects (bucket_id, name)
  select 'portraits', tests.who('kira') || '/00000000-0000-4000-9000-000000000001/' || f from unnest(array['photo', 'relief']) f;
update profiles set username = 'kira', intro = 'Hello.', disciplines = '{photography}', batch = '7',
  portrait = '00000000-0000-4000-9000-000000000001', status = 'approved' where id = tests.who('kira');

-- Google's part is played by a table.
create table tests.google (file text primary key, status int, body jsonb);
create function tests.file(name text) returns text language sql immutable as $$ select rpad(name || '_', 24, 'x') $$;
insert into tests.google values
  (tests.file('photo'), 200, '{"mimeType": "image/jpeg", "hasThumbnail": true, "imageMediaMetadata": {"width": 4000, "height": 3000, "rotation": 1}}'),
  (tests.file('second'), 200, '{"mimeType": "image/png", "hasThumbnail": true, "imageMediaMetadata": {"width": 1200, "height": 800}, "capabilities": {"canEdit": true}}'),
  (tests.file('video'), 200, '{"mimeType": "video/mp4", "hasThumbnail": true, "videoMediaMetadata": {"width": 1920, "height": 1080}}'),
  (tests.file('fresh'), 200, '{"mimeType": "video/mp4", "hasThumbnail": false}'),
  (tests.file('song'), 200, '{"mimeType": "audio/mpeg", "hasThumbnail": true}'),
  (tests.file('zip'), 200, '{"mimeType": "application/zip"}'),
  (tests.file('folder'), 200, '{"mimeType": "application/vnd.google-apps.folder"}'),
  (tests.file('binned'), 200, '{"mimeType": "image/jpeg", "hasThumbnail": true, "trashed": true}'),
  (tests.file('busy'), 429, null);
create or replace function private.ask_google(file text, resource_key text, out status int, out body jsonb)
language sql security definer set search_path = '' as $$
  select coalesce((select g.status from tests.google g where g.file = $1), 404), (select g.body from tests.google g where g.file = $1)
$$;

create function tests.links(variadic names text[]) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('id', tests.file(n), 'url', 'https://drive.google.com/file/d/' || tests.file(n) || '/view') order by at)
  from unnest(names) with ordinality as l (n, at)
$$;
create function tests.write(which uuid default null, disciplines text[] default '{photography}', caption text default 'Six in the morning.',
  client text default null, gear text[] default '{Fujifilm X-T5}', software text[] default '{}', files jsonb default tests.links('photo'))
returns uuid language sql as $$ select save_post(which, disciplines, caption, 'en', client, gear, software, files) $$;
-- The same links, each with a moment.
create function tests.at(moment jsonb, variadic names text[]) returns jsonb language sql as $$
  select jsonb_agg(l || jsonb_build_object('moment', moment)) from jsonb_array_elements(tests.links(variadic names)) l
$$;
create function tests.moments(which uuid) returns int[] language sql as $$
  select array_agg(moment order by place) from post_files where post = which
$$;
-- Remembers a post between two people, whoever may read it.
create function tests.remember(name text, id uuid) returns void language sql as $$ select set_config('tests.' || name, id::text, true) $$;
create function tests.post(name text) returns uuid language sql as $$ select current_setting('tests.' || name)::uuid $$;

-- ---------- Visitors ----------

select tests.become();
select throws_ok($$select check_file(tests.file('photo'))$$, '42501', null, 'visitors can''t ask about files');
select throws_ok('select tests.write()', '42501', null, 'visitors can''t write a post');
select throws_ok($$insert into posts (author) values (tests.who('kira'))$$, '42501', null, 'not even directly');
select throws_ok($$select publish_post(gen_random_uuid())$$, '42501', null, 'visitors can''t publish');
select throws_ok($$select common_kit()$$, '42501', null, 'visitors don''t need the list of gear');
select throws_ok($$select video_key()$$, '42501', null, 'or the key to look into a video');

-- ---------- What Google says about a file ----------

select tests.become('kira');
select results_eq($$select kind, width, height, pictured, editable, state from check_file(tests.file('photo'))$$,
  $$values ('photo', 3000, 4000, true, false, 'ready')$$, 'a photo is recognised, and a turned one is standing');
select is((select editable from check_file(tests.file('second'))), true, 'a file that anyone could change is noticed');
select is((select kind from check_file(tests.file('video'))), 'video', 'a video is recognised');
select is((select pictured from check_file(tests.file('fresh'))), false, 'a new video has no picture yet');
select is((select kind || pictured from check_file(tests.file('song'))), 'audiofalse', 'sound never has a picture');
select is((select state from check_file(tests.file('secret'))), 'closed', 'a file that isn''t shared is closed');
select is((select state from check_file(tests.file('binned'))), 'closed', 'and so is one in the bin');
select throws_ok($$select check_file(tests.file('zip'))$$, 'P0001', 'unfit', 'other kinds of files don''t fit');
select throws_ok($$select check_file(tests.file('folder'))$$, 'P0001', 'unfit', 'and folders neither');
select throws_ok($$select check_file(tests.file('busy'))$$, 'P0001', 'google_busy', 'when Google doesn''t answer, nothing is decided');
select throws_ok($$select check_file('../../etc/passwd_and_more')$$, 'P0001', 'unfit', 'a file id is only letters and numbers');
select throws_ok($$select check_file(tests.file('photo'), E'x\r\nHost: evil')$$, 'P0001', 'unfit', 'nothing can be smuggled into the question');
select throws_ok($$insert into files (id, kind, state) values (tests.file('mine'), 'photo', 'ready')$$, '42501', null, 'nobody can claim that a file is fine');
select throws_ok($$update files set state = 'ready'$$, '42501', null, 'or change what Google said');
select throws_ok($$select private.keep_file(null)$$, '42501', null, 'or call the inner functions');
select throws_ok($$select private.secret('google_drive')$$, '42501', null, 'or read the keys');
select throws_ok($$select * from vault.decrypted_secrets$$, '42501', null, 'in any way');
select throws_ok($$select check_file(tests.file('photo')) from generate_series(1, 60)$$, 'P0001', 'slow_down', 'nobody can ask without end');

-- ---------- Drafts ----------

select lives_ok($$select tests.remember('first', tests.write(files => '[]', gear => '{}', disciplines => '{}', caption => null))$$, 'a draft can start empty');
select throws_ok($$select publish_post(tests.post('first'))$$, 'P0001', 'files_missing', 'but can''t go up without a file');
select lives_ok($$select tests.write(tests.post('first'), files => tests.links('photo', 'secret'))$$, 'a draft may hold a file that isn''t shared yet');
select throws_ok($$select publish_post(tests.post('first'))$$, 'P0001', 'file_closed', 'but it can''t go up with one');
select tests.write(tests.post('first'), files => tests.links('song', 'photo'));
select throws_ok($$select publish_post(tests.post('first'))$$, 'P0001', 'picture_missing', 'the first file needs a picture for the wall');
select tests.write(tests.post('first'), disciplines => '{}');
select throws_ok($$select publish_post(tests.post('first'))$$, 'P0001', 'discipline_missing', 'a post needs a discipline');
select tests.write(tests.post('first'), gear => '{" "}');
select throws_ok($$select publish_post(tests.post('first'))$$, 'P0001', 'kit_missing', 'and at least one gear or software');
select throws_ok($$select tests.write(tests.post('first'), disciplines => '{photography,magic}')$$, 'P0001', 'unknown_discipline', 'only disciplines from the list');
select throws_ok($$select tests.write(tests.post('first'), disciplines => '{Photography}')$$, 'P0001', 'unknown_discipline', 'written exactly like there');
select tests.write(tests.post('first'), disciplines => '{aerial,photography,aerial,photo-editing,null}');
select is((select disciplines from posts where id = tests.post('first')), '{aerial,photography,photo-editing}'::text[], 'a post can be several things, each of them once, in the order they were chosen');
select throws_ok($$select tests.write(files => tests.links('never-checked'))$$, '23503', null, 'only files that Google was asked about');
select throws_ok($$select tests.write(files => jsonb_build_array(jsonb_build_object('id', tests.file('photo'), 'url', 'javascript:alert(1)')))$$, '23514', null, 'only links to Google Drive');
select throws_ok($$select tests.write(files => jsonb_build_array(jsonb_build_object('id', tests.file('photo'), 'url', 'https://drive.google.com.evil.test/x')))$$, '23514', null, 'and nothing that only looks like it');
select throws_ok($$select tests.write(files => tests.links('photo', 'photo'))$$, '23505', null, 'each file only once');
select throws_ok($$select tests.write(files => (select jsonb_agg('{}'::jsonb) from generate_series(1, 11)))$$, 'P0001', 'too_many_files', 'ten files at most');
select throws_ok($$select tests.write(caption => repeat('a', 601))$$, '23514', null, 'a story stays short');
select throws_ok($$select tests.write(gear => array[repeat('a', 61)])$$, 'P0001', 'too_long', 'and so does the name of a camera');
select tests.write(tests.post('first'), gear => '{" Fujifilm   X-T5 ", "fujifilm x-t5", "35mm f/2"}', client => '  Pasar  Kita ');
select results_eq($$select gear, client from posts where id = tests.post('first')$$, $$values ('{Fujifilm X-T5,35mm f/2}'::text[], 'Pasar Kita')$$, 'spaces are tidied and repeats are dropped');
select tests.become('huda');
select is_empty('select * from posts', 'nobody else sees a draft');
select is_empty('select * from post_files', 'nor its files');
select is_empty('select * from files', 'nor what Google said about them');
select tests.become('reviewer');
select is_empty('select * from posts', 'not even a reviewer');
select tests.become('admin');
select is_empty('select * from posts', 'or an admin');

-- ---------- Someone else's post ----------

select tests.become('huda');
select throws_ok($$select tests.write(tests.post('first'))$$, '42501', 'not_allowed', 'nobody can change it');
select throws_ok($$select publish_post(tests.post('first'))$$, '42501', 'not_allowed', 'publish it');
select throws_ok($$select withdraw_post(tests.post('first'))$$, '42501', 'not_allowed', 'take it down');
select throws_ok($$select delete_post(tests.post('first'))$$, '42501', 'not_allowed', 'or delete it');
select throws_ok($$update posts set caption = 'Hacked'$$, '42501', null, 'not directly either');
select throws_ok($$delete from post_files$$, '42501', null, 'nor its files');
select tests.become('admin');
select throws_ok($$select tests.write(tests.post('first'))$$, '42501', 'not_allowed', 'an admin can''t put words in someone''s mouth');

-- ---------- Going up ----------

select tests.become('huda');
select check_file(tests.file('photo'));
select tests.remember('early', tests.write());
select throws_ok($$select publish_post(tests.post('early'))$$, 'P0001', 'not_approved', 'nobody publishes before their page is approved');
select tests.become('kira');
select is((select publish_post(tests.post('first'))), 'six-in-the-morning', 'the address comes from the story');
select tests.remember('second', tests.write(client => 'Toko Dua', caption => null, files => tests.links('video')));
select is((select publish_post(tests.post('second'))), 'toko-dua', 'or from the client');
select tests.remember('third', tests.write(caption => null, gear => '{}', software => '{lightroom}'));
select is((select publish_post(tests.post('third'))), 'photography', 'or from the discipline, and software alone is enough');
select tests.remember('fourth', tests.write(caption => '写真', software => '{Lightroom}'));
select is((select publish_post(tests.post('fourth'))), 'photography-2', 'two posts never share an address');
select results_eq('select id from posts order by place', $$values (tests.post('fourth')), (tests.post('third')), (tests.post('second')), (tests.post('first'))$$, 'a new post goes first');
select order_posts(array[tests.post('first'), tests.post('early'), tests.post('second'), tests.post('third'), tests.post('fourth')]);
select results_eq('select id from posts order by place', $$values (tests.post('first')), (tests.post('second')), (tests.post('third')), (tests.post('fourth'))$$, 'the author chooses the order');
select tests.write(tests.post('first'), caption => 'New words.');
select is((select address from posts where id = tests.post('first')), 'six-in-the-morning', 'an address never changes');
select throws_ok($$select tests.write(tests.post('first'), files => '[]')$$, 'P0001', 'files_missing', 'a published post stays complete');
select throws_ok($$select tests.write(tests.post('first'), gear => '{}')$$, '23514', null, 'in every way');
select throws_ok($$select tests.write(tests.post('first'), disciplines => '{}')$$, '23514', null, 'with at least one discipline');
select throws_ok($$update posts set disciplines = '{video}'$$, '42501', null, 'and nobody changes those directly');
select save_post(tests.post('second'), in_discipline => 'video', in_caption => null, in_lang => 'en', in_client => 'Toko Dua', in_gear => '{Fujifilm X-T5}', in_software => '{}', in_files => tests.links('video'));
select results_eq($$select disciplines, discipline from posts where id = tests.post('second')$$, $$values ('{video}'::text[], 'video')$$, 'a page that was open since before there were several still saves');
select results_eq($$select name from common_kit() where kind = 'gear'$$, $$values ('Fujifilm X-T5')$$, 'often used gear is suggested');
select is((select count(*) from common_kit() where kind = 'software'), 1::bigint, 'and two ways to write one name count as one');

-- ---------- The cover of a video ----------

select lives_ok($$select tests.write(tests.post('second'), client => 'Toko Dua', files => tests.at('12480', 'video', 'photo'))$$, 'an author chooses the moment that stands for a video');
select is(tests.moments(tests.post('second')), '{12480,null}'::int[], 'and only a video has one');
select throws_ok($$select tests.write(tests.post('second'), files => tests.at('-1', 'video'))$$, '23514', null, 'no video begins before its start');
select throws_ok($$select tests.write(tests.post('second'), files => tests.at('86400001', 'video'))$$, '23514', null, 'or lasts longer than a day');
select throws_ok($$select tests.write(tests.post('second'), files => tests.at('"0; drop table posts"', 'video'))$$, '22P02', null, 'and a moment is only a number');
select throws_ok($$update post_files set moment = 1$$, '42501', null, 'nobody changes it directly');
select tests.become('huda');
select throws_ok($$select tests.write(tests.post('second'), files => tests.at('1', 'video'))$$, '42501', 'not_allowed', 'or on someone else''s post');
select tests.become('kira');
select is(tests.moments(tests.post('second')), '{12480,null}'::int[], 'so it is still the one its author chose');
select tests.write(tests.post('second'), client => 'Toko Dua', files => tests.links('video'));
select is(tests.moments(tests.post('second')), '{null}'::int[], 'and they can leave it to the website again');

select is(video_key(), null, 'without its key, nobody can look into a video in Google Drive');
reset role;
select vault.create_secret('for pages', 'google_drive_page');
select tests.become('kira');
select is(video_key(), 'for pages', 'with it, people who are signed in can');
select throws_ok($$select private.secret('google_drive_page')$$, '42501', null, 'and no other key can be asked for');

-- ---------- What visitors see ----------

select tests.become();
select is_empty('select * from posts', 'nothing while the house is closed');
reset role;
select is((select changed_at from private.site), null, 'and nobody builds the website for it');
update settings set people_open = true;
select tests.become();
select is((select count(*) from posts), 4::bigint, 'every published post once it opens');
select is((select count(*) from files), 2::bigint, 'with exactly their files');
select tests.become('kira');
select withdraw_post(tests.post('fourth'));
select tests.become();
select is((select count(*) from posts), 3::bigint, 'a post that was taken down is gone');
select tests.become('kira');
select publish_post(tests.post('fourth'));
select is((select place from posts where id = tests.post('fourth')), 5, 'and comes back to its old place');

-- ---------- Hiding ----------

select throws_ok($$select hide_post(tests.post('first'), 'x')$$, '42501', 'admins_only', 'a contributor can''t hide a post');
select tests.become('reviewer');
select throws_ok($$select hide_post(tests.post('first'), 'x')$$, '42501', 'admins_only', 'and neither can a reviewer');
select tests.become('admin');
select throws_ok($$select hide_post(tests.post('first'), ' ')$$, 'P0001', 'note_missing', 'an admin has to say why');
select lives_ok($$select hide_post(tests.post('first'), 'The client asked for it.')$$, 'and then can');
select tests.become();
select is_empty($$select from posts where id = tests.post('first')$$, 'visitors no longer see it');
select tests.become('kira');
select is((select hidden from posts where id = tests.post('first')), 'The client asked for it.', 'its author reads why');
select throws_ok($$select show_post(tests.post('first'))$$, '42501', 'admins_only', 'but can''t undo it');
select publish_post(tests.post('first'));
select tests.become();
select is_empty($$select from posts where id = tests.post('first')$$, 'not by publishing it again either');

-- ---------- A file that disappears ----------

reset role;
select vault.create_secret('test', 'google_drive');
delete from tests.google where file = tests.file('video');
select private.recheck_files();
select is((select state from files where id = tests.file('video')), 'ready', 'missing for one night may be a mistake');
select private.recheck_files();
select is((select state from files where id = tests.file('video')), 'closed', 'after two, its author hears about it');
select tests.become('huda');
select check_file(tests.file('second'));
reset role;
delete from tests.google where file = tests.file('photo');
select tests.become('huda');
select is((select state from check_file(tests.file('photo'), 'wrong')), 'closed', 'a wrong link is closed for whoever tries it');
reset role;
select is((select state from files where id = tests.file('photo')), 'ready', 'but doesn''t touch anyone else''s wall');

-- ---------- Building the website again ----------

select isnt((select changed_at from private.site), null, 'a change that visitors see is noticed');
select private.ask_rebuild();
select is((select request from private.site), null, 'without a key, GitHub isn''t asked');
select vault.create_secret('test', 'github_rebuild');
select private.ask_rebuild();
select isnt((select request from private.site), null, 'with one, it is');
select is((select count(*) from net.http_request_queue), 1::bigint, 'once');
select private.ask_rebuild();
select is((select count(*) from net.http_request_queue), 1::bigint, 'and not again for the same change');
select tests.become('kira');
select throws_ok('select site_trouble()', '42501', 'not_allowed', 'only reviewers and admins hear about trouble');
reset role;
delete from auth.users where id = tests.who('kira');
select is_empty($$select from posts where author = tests.who('kira')$$, 'when someone leaves, their work goes with them');

select * from finish();
rollback;
