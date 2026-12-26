-- Tries to get a checkmark that nobody gave. Run with `npx supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(85);

-- ---------- A small house ----------

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'admin@test.local', '{"full_name": "Ayu Admin"}'),
  ('00000000-0000-4000-8000-00000000000c', 'reviewer@test.local', '{"full_name": "Raka Reviewer"}'),
  ('00000000-0000-4000-8000-00000000000d', 'other@test.local', '{"full_name": "Sari Reviewer"}'),
  ('00000000-0000-4000-8000-000000000001', 'kira@test.local', '{"full_name": "Kira"}'),
  ('00000000-0000-4000-8000-000000000002', 'huda@test.local', '{"full_name": "Huda"}');
update members set role = 'admin' where id::text like '%0a';
update members set role = 'reviewer' where id::text like '%0c' or id::text like '%0d';
update settings set people_open = true;

create schema tests;
create function tests.who(whom text) returns uuid language sql as $$
  select ('00000000-0000-4000-8000-00000000000' ||
    case whom when 'admin' then 'a' when 'reviewer' then 'c' when 'other' then 'd' when 'kira' then '1' when 'huda' then '2' end)::uuid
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

-- Everyone but Huda is approved, does three things, and has a photo on the wall. Kira also has a video that isn't published.
insert into storage.objects (bucket_id, name)
  select 'portraits', p.id || '/00000000-0000-4000-9000-000000000001/' || f from profiles p, unnest(array['photo', 'relief']) f;
update profiles set username = right(id::text, 1) || '-someone', intro = 'Hello.', disciplines = '{photography,video,sound}', batch = '7',
  portrait = '00000000-0000-4000-9000-000000000001', status = case when id = tests.who('huda') then 'waiting' else 'approved' end;
insert into posts (author, address, disciplines, gear, status, published_at)
  select id, 'photo', '{photography}', '{Fujifilm X-T5}', 'published', now() from profiles;
insert into posts (author, disciplines) values (tests.who('kira'), '{video}');
insert into posts (author, address, disciplines, gear, status, hidden)
  values (tests.who('kira'), 'song', '{sound}', '{Zoom H6}', 'published', 'Not ours.');
update private.site set changed_at = null;

create function tests.state(whom text, what text default 'photography') returns text language sql security definer as $$
  select state from public.checkmark_requests where person = tests.who(whom) and discipline = what
$$;

-- ---------- Visitors ----------

select tests.become();
select throws_ok($$select ask_checkmark('photography')$$, '42501', null, 'visitors can''t ask');
select throws_ok($$select answer_checkmark(tests.who('kira'), 'photography', true, null)$$, '42501', null, 'or answer');
select throws_ok($$select take_checkmark(tests.who('kira'), 'photography', 'x')$$, '42501', null, 'or take one back');
select throws_ok($$select give_checkmark(tests.who('kira'), 'photography', null)$$, '42501', null, 'or give one');
select throws_ok($$select set_looks_after(tests.who('kira'), '{photography}')$$, '42501', null, 'or choose who looks after what');
select throws_ok('select * from checkmark_requests', '42501', null, 'they never see that someone asked');
select throws_ok('select * from looks_after', '42501', null, 'or who looks after what');
select throws_ok($$insert into checkmarks values (tests.who('kira'), 'photography')$$, '42501', null, 'or write a checkmark');

-- ---------- Asking ----------

select tests.become('huda');
select throws_ok($$select ask_checkmark('photography')$$, 'P0001', 'work_missing', 'a page has to be approved first');
select tests.become('kira');
select throws_ok($$select ask_checkmark('video')$$, 'P0001', 'work_missing', 'a draft is not enough');
select throws_ok($$select ask_checkmark('sound')$$, 'P0001', 'work_missing', 'and neither is a post that was taken down');
select throws_ok($$select ask_checkmark('magic')$$, 'P0001', 'work_missing', 'only what is on their page');
select throws_ok('select ask_checkmark(null)', 'P0001', 'work_missing', 'and not nothing');
select lives_ok($$select ask_checkmark('photography')$$, 'with a published post, anyone can ask');
select throws_ok($$select ask_checkmark('photography')$$, 'P0001', 'not_now', 'but not twice at once');
select is(tests.state('kira'), 'asked', 'and then it waits');

-- ---------- What nobody may do for themselves ----------

select throws_ok($$insert into checkmarks values (tests.who('kira'), 'photography')$$, '42501', null, 'write their own checkmark');
select throws_ok($$update checkmark_requests set state = 'given'$$, '42501', null, 'answer their own question');
select throws_ok($$delete from checkmark_requests$$, '42501', null, 'make a question disappear');
select throws_ok($$insert into looks_after values (tests.who('kira'), 'photography')$$, '42501', null, 'look after something');
select throws_ok($$select answer_checkmark(tests.who('kira'), 'photography', true, null)$$, '42501', 'not_allowed', 'give themselves a checkmark');
select throws_ok($$select set_looks_after(tests.who('kira'), '{photography}')$$, '42501', 'admins_only', 'choose what they look after');
select throws_ok($$select private.note_checkmark(tests.who('kira'), 'checkmark given', 'photography', null)$$, '42501', null, 'write into the history');
select throws_ok($$select private.must_look_after(tests.who('kira'), 'photography')$$, '42501', null, 'call the inner functions');
select tests.become('huda');
select is_empty('select * from checkmark_requests', 'nobody else sees that someone asked');

-- ---------- Reviewers ----------

select tests.become('reviewer');
select is((select count(*) from checkmark_requests), 1::bigint, 'a reviewer sees who asked');
select throws_ok($$select answer_checkmark(tests.who('kira'), 'photography', true, null)$$, '42501', 'not_yours', 'a new reviewer looks after nothing yet');
select throws_ok($$select set_looks_after(tests.who('reviewer'), '{photography}')$$, '42501', 'admins_only', 'and can''t choose that themselves');
select throws_ok($$select set_looks_after(tests.who('other'), '{photography}')$$, '42501', 'admins_only', 'or for another reviewer');
select tests.become('admin');
select throws_ok($$select set_looks_after(tests.who('kira'), '{photography}')$$, 'P0001', 'not_now', 'only reviewers look after a discipline');
select throws_ok($$select set_looks_after(tests.who('reviewer'), '{magic}')$$, 'P0001', 'unknown_discipline', 'and only one that exists');
select lives_ok($$select set_looks_after(tests.who('reviewer'), '{photography,video}')$$, 'an admin chooses what a reviewer looks after');
select lives_ok($$select set_looks_after(tests.who('other'), '{sound}')$$, 'for each of them');
select tests.become('other');
select throws_ok($$select answer_checkmark(tests.who('kira'), 'photography', true, null)$$, '42501', 'not_yours', 'someone who looks after sound can''t answer about photography');
select tests.become('reviewer');
select lives_ok($$select ask_checkmark('photography')$$, 'a reviewer can ask, like everyone');
select throws_ok($$select answer_checkmark(tests.who('reviewer'), 'photography', true, null)$$, '42501', 'not_yourself', 'but never answers themselves');
select throws_ok($$select answer_checkmark(tests.who('kira'), 'photography', false, ' ')$$, 'P0001', 'note_missing', '"not yet" needs a few words');
select throws_ok($$select answer_checkmark(tests.who('kira'), 'photography', null, 'x')$$, 'P0001', 'not_now', 'and an answer is yes or not yet');
select throws_ok($$select answer_checkmark(tests.who('kira'), 'video', true, null)$$, 'P0001', 'not_now', 'an answer needs a question');
select lives_ok($$select answer_checkmark(tests.who('kira'), 'photography', false, ' Show us two more. ')$$, 'a reviewer can say "not yet"');
select is_empty('select * from checkmarks', 'and then there is no checkmark');
reset role;
select is((select changed_at from private.site), null, 'and visitors have nothing new to see');

select tests.become('kira');
select results_eq('select state, note from checkmark_requests', $$values ('not yet', 'Show us two more.')$$, 'the person reads why');
select is_empty('select * from events', 'but not who said it');
select lives_ok($$select ask_checkmark('photography')$$, 'and can ask again');
select is((select note from checkmark_requests), null, 'which starts fresh');
select withdraw_post(id) from posts where address = 'photo' and author = tests.who('kira');
select tests.become('reviewer');
select throws_ok($$select answer_checkmark(tests.who('kira'), 'photography', true, null)$$, 'P0001', 'work_missing', 'without work there is nothing to say yes to');
select is(tests.state('kira'), 'asked', 'so the question stays');
reset role;
update posts set status = 'published' where address = 'photo';
update private.site set changed_at = null;

select tests.become('reviewer');
select lives_ok($$select answer_checkmark(tests.who('kira'), 'photography', true, null)$$, 'a reviewer can give a checkmark');
select throws_ok($$select answer_checkmark(tests.who('kira'), 'photography', false, 'x')$$, 'P0001', 'not_now', 'and an answer is given once');
select tests.become('kira');
select throws_ok($$select ask_checkmark('photography')$$, 'P0001', 'not_now', 'whoever has one doesn''t ask again');

-- ---------- What visitors see ----------

reset role;
select isnt((select changed_at from private.site), null, 'a checkmark builds the website again');
select tests.become();
select results_eq('select person, discipline from checkmarks', $$values (tests.who('kira'), 'photography')$$, 'visitors see exactly that one');
reset role;
update profiles set status = 'offline' where id = tests.who('kira');
select tests.become();
select is_empty('select * from checkmarks', 'and not while the page is offline');
reset role;
update profiles set status = 'approved' where id = tests.who('kira');
update private.site set changed_at = null;

-- ---------- Taking one back ----------

select tests.become('kira');
select throws_ok($$select take_checkmark(tests.who('kira'), 'photography', 'x')$$, '42501', 'not_allowed', 'a contributor can''t take one back');
select tests.become('other');
select throws_ok($$select take_checkmark(tests.who('kira'), 'photography', 'x')$$, '42501', 'not_yours', 'and neither can a reviewer of something else');
select tests.become('reviewer');
select throws_ok($$select take_checkmark(tests.who('kira'), 'photography', '')$$, 'P0001', 'note_missing', 'it needs a few words');
select lives_ok($$select take_checkmark(tests.who('kira'), 'photography', 'Let''s talk.')$$, 'a reviewer who looks after it can');
select throws_ok($$select take_checkmark(tests.who('kira'), 'photography', 'x')$$, 'P0001', 'not_now', 'once');
select results_eq($$select what, discipline from events where person = tests.who('kira') order by id$$,
  $$values ('checkmark asked', 'photography'), ('checkmark not yet', 'photography'), ('checkmark asked', 'photography'),
    ('checkmark given', 'photography'), ('checkmark taken back', 'photography')$$, 'the history keeps every step');
reset role;
select isnt((select changed_at from private.site), null, 'and the website is built again');

-- ---------- Giving one without being asked ----------

select tests.become('kira');
select throws_ok($$select give_checkmark(tests.who('kira'), 'photography', null)$$, '42501', 'not_allowed', 'a contributor can''t give themselves one');
select throws_ok($$select give_checkmark(tests.who('other'), 'photography', null)$$, '42501', 'not_allowed', 'or anyone else');
select throws_ok($$select private.give_checkmark(tests.who('kira'), 'photography', null)$$, '42501', 'not_allowed', 'also not through the inner function');
select tests.become('other');
select throws_ok($$select give_checkmark(tests.who('kira'), 'photography', null)$$, '42501', 'not_yours', 'a reviewer of something else can''t either');
select tests.become('reviewer');
select throws_ok($$select give_checkmark(tests.who('reviewer'), 'photography', null)$$, '42501', 'not_yourself', 'and never to themselves');
select throws_ok($$select give_checkmark(tests.who('kira'), 'video', null)$$, 'P0001', 'work_missing', 'a draft is not enough');
select throws_ok($$select give_checkmark(tests.who('huda'), 'photography', null)$$, 'P0001', 'work_missing', 'and the page has to be approved');
select is(tests.state('huda'), null, 'which leaves nothing behind');
reset role;
update private.site set changed_at = null;
select tests.become('reviewer');
select lives_ok($$select give_checkmark(tests.who('other'), 'photography', ' Lovely light. ')$$, 'a reviewer can give one to someone who never asked');
select throws_ok($$select give_checkmark(tests.who('other'), 'photography', null)$$, 'P0001', 'not_now', 'once');
select lives_ok($$select give_checkmark(tests.who('kira'), 'photography', ' ')$$, 'also after one was taken back');
reset role;
select isnt((select changed_at from private.site), null, 'and the website is built again');
select results_eq($$select what, detail, actor from events where person = tests.who('other') and discipline is not null$$,
  $$values ('checkmark given', 'Lovely light.', tests.who('reviewer'))$$, 'the history says who gave it');
select tests.become('other');
select results_eq($$select state, note from checkmark_requests where person = tests.who('other')$$, $$values ('given', 'Lovely light.')$$, 'the person reads the words');
select throws_ok($$select ask_checkmark('photography')$$, 'P0001', 'not_now', 'and doesn''t have to ask any more');
select tests.become('admin');
select throws_ok($$select give_checkmark(tests.who('kira'), 'sound', null)$$, 'P0001', 'work_missing', 'an admin needs something to look at too');
select throws_ok('select give_checkmark(null, null, null)', 'P0001', 'work_missing', 'and someone to give it to');
select ask_checkmark('photography');
select lives_ok($$select give_checkmark(tests.who('admin'), 'photography', null)$$, 'giving one also answers whoever had asked');
select take_checkmark(tests.who('admin'), 'photography', 'Again, the long way.');
reset role;
delete from checkmarks;
delete from checkmark_requests;

-- ---------- Admins, and roles that change ----------

select tests.become('admin');
select ask_checkmark('photography');
select lives_ok($$select answer_checkmark(tests.who('admin'), 'photography', true, 'Someone has to be first.')$$, 'an admin may decide about anyone, themselves included');
select set_role(tests.who('reviewer'), 'contributor');
select is_empty($$select * from looks_after where person = tests.who('reviewer')$$, 'whoever stops being a reviewer looks after nothing');
select tests.become('reviewer');
select throws_ok($$select answer_checkmark(tests.who('kira'), 'photography', true, null)$$, '42501', 'not_allowed', 'and can''t answer any more');
select tests.become('admin');
select set_role(tests.who('reviewer'), 'reviewer');
select is_empty($$select * from looks_after where person = tests.who('reviewer')$$, 'also not when they come back');
reset role;
delete from auth.users where id = tests.who('admin');
select is_empty($$select * from checkmarks$$, 'when someone leaves, their checkmarks go with them');
select is((select count(*) from posts), 6::bigint, 'and everyone else''s work stays');

select * from finish();
rollback;
