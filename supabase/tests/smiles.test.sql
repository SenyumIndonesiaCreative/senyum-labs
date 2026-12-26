-- Tries to cheat with Smiles. Run with `npx supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(47);

-- ---------- A small house with an open door ----------

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'admin@test.local', '{"full_name": "Ayu Admin"}'),
  ('00000000-0000-4000-8000-000000000001', 'kira@test.local', '{"full_name": "Kira"}'),
  ('00000000-0000-4000-8000-000000000002', 'huda@test.local', '{"full_name": "Huda"}');
update members set role = 'admin' where id::text like '%0a';

create schema tests;
create function tests.who(whom text) returns uuid language sql as $$
  select ('00000000-0000-4000-8000-00000000000' || case whom when 'admin' then 'a' when 'kira' then '1' when 'huda' then '2' end)::uuid
$$;
-- From here on, act as this person. Without a name, act as a visitor.
create function tests.become(whom text default null) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    case when whom is null then '{"role": "anon"}'
      else json_build_object('sub', tests.who(whom), 'role', 'authenticated')::text end, true);
  perform set_config('role', case when whom is null then 'anon' else 'authenticated' end, true);
end $$;
-- What the browser and Cloudflare send along.
create function tests.connect(headers text) returns void language sql as $$ select set_config('request.headers', headers, true) $$;
create function tests.code(n int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-a000-' || lpad(n::text, 12, '0'))::uuid $$;
grant usage on schema tests to anon, authenticated;
alter default privileges in schema tests grant execute on functions to public;

insert into storage.objects (bucket_id, name)
  select 'portraits', id || '/00000000-0000-4000-9000-000000000001/' || f
  from unnest(array[tests.who('kira'), tests.who('huda')]) id, unnest(array['photo', 'relief']) f;
update profiles set username = 'kira', intro = 'Hello.', disciplines = '{photography}', batch = '7',
  portrait = '00000000-0000-4000-9000-000000000001', status = 'approved' where id = tests.who('kira');
update profiles set username = 'huda', intro = 'Hello.', disciplines = '{photography}', batch = '7',
  portrait = '00000000-0000-4000-9000-000000000001', status = 'approved' where id = tests.who('huda');
insert into posts (author, address, disciplines, gear, status)
  select tests.who('kira'), a, '{photography}', '{Pencil}', 'published' from unnest(array['one', 'two', 'three', 'four']) a;
insert into posts (author, address, disciplines, gear) values (tests.who('kira'), 'draft', '{photography}', '{Pencil}');
insert into posts (author, address, disciplines, gear, status) values (tests.who('huda'), 'hers', '{photography}', '{Pencil}', 'published');
update posts set hidden = 'x' where address = 'four';

select tests.connect('{"cf-connecting-ip": "203.0.113.7"}');
select tests.become();
select throws_ok($$select smile_at('kira', 'one', true, tests.code(1))$$, 'P0001', 'post_gone', 'nothing happens while the house is closed');
reset role;
update settings set people_open = true;
update private.site set changed_at = null;

-- ---------- Visitors ----------

select tests.become();
select results_eq($$select * from smiles_at('kira', 'one')$$, $$values (0, false, false)$$, 'a visitor sees how many there are');
select results_eq($$select * from smile_at('kira', 'one', true, tests.code(1))$$, $$values (1, true, false)$$, 'and gives one without an account');
select results_eq($$select * from smile_at('kira', 'one', true, tests.code(1))$$, $$values (1, true, false)$$, 'a second one doesn''t count');
select results_eq($$select * from smiles_at('kira', 'one', tests.code(1))$$, $$values (1, true, false)$$, 'the site remembers it');
select results_eq($$select * from smile_at('kira', 'one', true, tests.code(2))$$, $$values (2, true, false)$$, 'someone else gives their own');
select results_eq($$select * from smile_at('kira', 'one', false, tests.code(1))$$, $$values (1, false, false)$$, 'it can be taken back');
select results_eq($$select * from smile_at('kira', 'one', false, tests.code(1))$$, $$values (1, false, false)$$, 'only once, and never someone else''s');
select throws_ok($$select smile_at('kira', 'one', true)$$, '42501', 'not_allowed', 'a Smile comes from someone');
select throws_ok($$select smile_at('kira', 'one', null, tests.code(1))$$, '42501', 'not_allowed', 'who knows what they want');
select throws_ok($$select smile_at('kira', 'draft', true, tests.code(1))$$, 'P0001', 'post_gone', 'nobody can Smile at a draft');
select throws_ok($$select smiles_at('kira', 'draft')$$, 'P0001', 'post_gone', 'or find out that there is one');
select throws_ok($$select smile_at('kira', 'four', true, tests.code(1))$$, 'P0001', 'post_gone', 'or at a hidden post');
select throws_ok('select * from smiles', '42501', null, 'visitors can''t read who smiled');
select throws_ok($$insert into smiles (post, visitor) values (gen_random_uuid(), 'x')$$, '42501', null, 'or write a Smile directly');
select throws_ok('delete from smiles', '42501', null, 'or remove them');
select throws_ok('select my_smiles()', '42501', null, 'or ask as an author');
select throws_ok('select keep_smiles(tests.code(2))', '42501', null, 'or keep Smiles without an account');
select throws_ok('select private.place()', '42501', null, 'or call the inner functions');
select throws_ok('select private.new_day()', '42501', null, 'or start a new day');
select throws_ok('select * from private.nearby', '42501', null, 'or see where Smiles came from');

-- ---------- With an account ----------

select tests.become('huda');
select results_eq($$select * from smile_at('kira', 'one', true)$$, $$values (2, true, false)$$, 'an account needs no code');
select results_eq($$select * from smile_at('kira', 'one', true, tests.code(3))$$, $$values (2, true, false)$$, 'and another browser gives no second Smile');
select throws_ok($$select smile_at('huda', 'hers', true)$$, 'P0001', 'own_post', 'nobody Smiles at their own post');
select is((select own from smiles_at('huda', 'hers')), true, 'the site knows it is theirs');
select throws_ok('select * from smiles', '42501', null, 'people with an account can''t read who smiled either');
select is_empty('select * from my_smiles()', 'and hear only about their own posts');
select tests.become('admin');
select throws_ok('select * from smiles', '42501', null, 'not even an admin can');

-- Smiles from before signing in.
select tests.become();
select smile_at('kira', 'one', true, tests.code(4));
select smile_at('kira', 'two', true, tests.code(4));
select smile_at('huda', 'hers', true, tests.code(4));
select tests.become('huda');
select lives_ok('select keep_smiles(tests.code(4))', 'they move to the account');
select results_eq($$select * from smiles_at('kira', 'two')$$, $$values (1, true, false)$$, 'and stay given');
select is((select times from smiles_at('kira', 'one')), 2, 'two from the same person become one');
select is((select times from smiles_at('huda', 'hers')), 0, 'and one on their own post goes');
select tests.become();
select is((select given from smiles_at('kira', 'two', tests.code(4))), false, 'the browser no longer has them');

-- ---------- Too many ----------

select lives_ok($$select smile_at('kira', 'three', true, tests.code(n)) from generate_series(101, 130) n$$, 'a whole class can Smile on one Wi-Fi');
select throws_ok($$select smile_at('kira', 'three', true, tests.code(131))$$, 'P0001', 'many_smiles', 'but not without end');
select lives_ok($$select smile_at('kira', 'three', w, tests.code(101)) from generate_series(1, 40) n, unnest(array[false, true]) w$$, 'someone who changes their mind is still welcome');
select tests.connect('{"cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1"}');
select throws_ok($$select smile_at('kira', 'three', true, tests.code(131))$$, 'P0001', 'many_smiles', 'a made-up address doesn''t help');
select tests.connect('{"cf-connecting-ip": "203.0.113.8"}');
select lives_ok($$select smile_at('kira', 'three', true, tests.code(131))$$, 'another connection has its own limit');
select throws_ok($$select smile_at('kira', a, true, tests.code(n)) from unnest(array['one', 'two', 'three']) a, generate_series(200, 224) n$$,
  'P0001', 'many_smiles', 'and there is one for all posts together');
reset role;
select tests.connect('{"cf-connecting-ip": "2001:db8:1:2:aaaa::1"}');
create temp table first_place as select private.place() as it;
select tests.connect('{"cf-connecting-ip": "2001:db8:1:2:bbbb::2"}');
select is(private.place(), (select it from first_place), 'one home is one place, whichever of its long addresses it uses');
select tests.connect('{"x-forwarded-for": "1.2.3.4, 203.0.113.9"}');
select isnt(private.place(), (select it from first_place), 'without Cloudflare''s word, the end of the list counts');
select private.new_day();
select is_empty('select * from private.nearby', 'every night the places are forgotten');

-- ---------- Only ever for one post ----------

select tests.become('kira');
select results_eq($$select p.address, s.times from my_smiles() s join posts p on p.id = s.post order by 1$$,
  $$values ('one', 2), ('three', 31), ('two', 1)$$, 'an author sees them post by post');
reset role;
select is((select changed_at from private.site), null, 'a Smile never builds the website again');
select tests.become('kira');
select withdraw_post(id) from posts where address = 'three';
select is((select times from my_smiles() s join posts p on p.id = s.post where address = 'three'), 31, 'a post that comes down keeps them');
reset role;
select is((select array_agg(p.oid::regproc::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prosrc ~ 'public\.smiles'),
  '{private.keep_smiles,private.my_smiles,private.smile_at,private.smiles_at}', 'no other function touches them, so nothing adds them up');
select is_empty($$select from information_schema.view_table_usage where table_name = 'smiles'$$, 'and no view does');

select * from finish();
rollback;
