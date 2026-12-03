-- Phase 3 tests: posts, photos, reactions, comments, push subscriptions.
-- Runs in one transaction and ROLLS BACK (nothing is kept). Run: npm run test:db

begin;

-- ---------------------------------------------------------------------------
-- Helpers (same as phase1_rls.sql)
-- ---------------------------------------------------------------------------
create schema tests;
grant usage on schema tests to authenticated, anon;

create function tests.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create function tests.logout() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
end $$;

create function tests.throws(p_sql text, p_code text default '42501') returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlstate = p_code then return; end if;
    raise exception 'FAIL expected error % but got % (%) for: %', p_code, sqlstate, sqlerrm, p_sql;
  end;
  raise exception 'FAIL expected error % but it succeeded: %', p_code, p_sql;
end $$;

create function tests.rows(p_sql text, p_rows int) returns void language plpgsql as $$
declare n int;
begin
  execute p_sql;
  get diagnostics n = row_count;
  if n <> p_rows then
    raise exception 'FAIL expected % row(s) but got % for: %', p_rows, n, p_sql;
  end if;
end $$;

create function tests.eq(p_actual anyelement, p_expected anyelement, p_msg text) returns void
language plpgsql as $$
begin
  if p_actual is distinct from p_expected then
    raise exception 'FAIL %: expected %, got %', p_msg, p_expected, p_actual;
  end if;
end $$;


grant execute on all functions in schema tests to authenticated, anon;

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-000000000001', 'su@test.local',        '{"full_name":"Super Admin"}'),
  ('00000000-0000-4000-8000-000000000002', 'secretary@test.local', '{"full_name":"Setiausaha"}'),
  ('00000000-0000-4000-8000-000000000003', 'treasurer@test.local', '{"full_name":"Bendahari"}'),
  ('00000000-0000-4000-8000-000000000004', 'trainer@test.local',   '{"full_name":"Jurulatih"}'),
  ('00000000-0000-4000-8000-000000000005', 'member1@test.local',   '{"full_name":"Ahli Satu"}'),
  ('00000000-0000-4000-8000-000000000006', 'member2@test.local',   '{"full_name":"Ahli Dua"}'),
  ('00000000-0000-4000-8000-000000000007', 'advisor@test.local',   '{"full_name":"Penasihat"}'),
  ('00000000-0000-4000-8000-000000000008', 'pending@test.local',   '{"full_name":"Menunggu"}');
update public.profiles set status = 'active', pdpa_consent_at = now()
where email like '%@test.local' and email <> 'pending@test.local';
update public.profiles set permission_level = 'super_admin' where email = 'su@test.local';
update public.profiles set permission_level = 'trainer' where email = 'trainer@test.local';
update public.profiles set permission_level = 'viewer' where email = 'advisor@test.local';
insert into public.title_assignments (profile_id, title_id, term_id)
select '00000000-0000-4000-8000-000000000002', id, public.current_term_id() from public.titles where name_ms = 'Setiausaha';
insert into public.title_assignments (profile_id, title_id, term_id)
select '00000000-0000-4000-8000-000000000003', id, public.current_term_id() from public.titles where name_ms = 'Bendahari';

-- ---------------------------------------------------------------------------
-- Exco (Bendahari) writes posts
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000003');
select tests.rows($$insert into public.posts (id, author_id, body, category, audience, status)
  values ('20000000-0000-4000-8000-000000000001', auth.uid(), 'Latihan ditangguhkan', 'latihan', 'all', 'published')$$, 1);
select tests.rows($$insert into public.posts (id, author_id, body, audience, status)
  values ('20000000-0000-4000-8000-000000000002', auth.uid(), 'Mesyuarat exco', 'exco', 'published')$$, 1);
select tests.rows($$insert into public.posts (id, author_id, body, status)
  values ('20000000-0000-4000-8000-000000000003', auth.uid(), 'Draf', 'draft')$$, 1);
select tests.rows($$insert into public.posts (id, author_id, body, status, publish_at)
  values ('20000000-0000-4000-8000-000000000004', auth.uid(), 'Esok', 'scheduled', now() + interval '1 day')$$, 1);
select tests.throws($$insert into public.posts (author_id, body, status)
  values ('00000000-0000-4000-8000-000000000005', 'Pretend to be member', 'published')$$);
-- Program posts need a real program (Phase 4 adds the link; see phase4 tests).
select tests.throws($$insert into public.posts (author_id, body, audience, program_id)
  values (auth.uid(), 'x', 'program', gen_random_uuid())$$, '23503');
select tests.eq((select published_at is not null from public.posts where id = '20000000-0000-4000-8000-000000000001'),
  true, 'published_at set on publish');
select tests.eq((select published_at from public.posts where id = '20000000-0000-4000-8000-000000000003'),
  null::timestamptz, 'draft has no published_at');
select tests.rows($$insert into public.post_media (post_id, storage_path, width, height, display_order)
  values ('20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001/a.webp', 1600, 900, 0)$$, 1);
select tests.logout();

-- Notifications queued only for published posts.
select tests.eq((select count(*) from public.notification_outbox
                 where post_id::text like '20000000-%'), 2::bigint, 'two published posts queued for push');

-- 10-photo limit
do $$
begin
  for i in 1..9 loop
    insert into public.post_media (post_id, storage_path, width, height, display_order)
    values ('20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001/x' || i || '.webp', 10, 10, i);
  end loop;
end $$;
select tests.throws($$insert into public.post_media (post_id, storage_path, width, height)
  values ('20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001/eleven.webp', 10, 10)$$, 'P0001');

-- ---------------------------------------------------------------------------
-- Ordinary member: reads, reacts, comments; can't post or see exco posts
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000005');
select tests.eq((select count(*) from public.posts where id::text like '20000000-%'), 1::bigint,
  'member sees only the published all-members post');
select tests.eq((select count(*) from public.posts where audience = 'exco'), 0::bigint,
  'a member cannot see exco posts via the API');
select tests.eq((select count(*) from public.post_media where post_id = '20000000-0000-4000-8000-000000000001'),
  10::bigint, 'member sees photos of visible posts');
select tests.throws($$insert into public.posts (author_id, body, status) values (auth.uid(), 'Hai', 'published')$$);
select tests.rows($$update public.posts set pinned = true$$, 0);
select tests.rows($$delete from public.posts$$, 0);
select tests.throws($$insert into public.post_media (post_id, storage_path, width, height)
  values ('20000000-0000-4000-8000-000000000003', 'evil.webp', 1, 1)$$);
-- Reactions: one per member, changeable.
select tests.rows($$insert into public.post_reactions (post_id, profile_id, type)
  values ('20000000-0000-4000-8000-000000000001', auth.uid(), 'like')$$, 1);
select tests.throws($$insert into public.post_reactions (post_id, profile_id, type)
  values ('20000000-0000-4000-8000-000000000001', auth.uid(), 'fire')$$, '23505');
select tests.rows($$update public.post_reactions set type = 'fire' where profile_id = auth.uid()$$, 1);
select tests.throws($$insert into public.post_reactions (post_id, profile_id, type)
  values ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000006', 'like')$$);
select tests.throws($$insert into public.post_reactions (post_id, profile_id, type)
  values ('20000000-0000-4000-8000-000000000002', auth.uid(), 'like')$$);
-- Comments
select tests.rows($$insert into public.post_comments (id, post_id, profile_id, body)
  values ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', auth.uid(), 'Baik!')$$, 1);
select tests.throws($$insert into public.post_comments (post_id, profile_id, body)
  values ('20000000-0000-4000-8000-000000000002', auth.uid(), 'Nampak?')$$);
select tests.throws($$insert into public.post_comments (post_id, profile_id, body)
  values ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000006', 'Menyamar')$$);
select tests.throws($$update public.post_comments set body = 'ubah'$$);
select tests.eq((select count from public.post_reaction_counts
                 where post_id = '20000000-0000-4000-8000-000000000001' and type = 'fire'), 1, 'reaction count');
select tests.eq((select count from public.post_comment_counts
                 where post_id = '20000000-0000-4000-8000-000000000001'), 1, 'comment count');
-- Comment rate limit: 5 a minute.
do $$
begin
  for i in 1..4 loop
    insert into public.post_comments (post_id, profile_id, body)
    values ('20000000-0000-4000-8000-000000000001', auth.uid(), 'spam ' || i);
  end loop;
end $$;
select tests.throws($$insert into public.post_comments (post_id, profile_id, body)
  values ('20000000-0000-4000-8000-000000000001', auth.uid(), 'too many')$$, 'P0001');
-- Push subscription: own only.
select public.save_push_subscription('https://push.example.com/abc', 'key', 'auth');
select tests.eq((select count(*) from public.push_subscriptions), 1::bigint, 'member saves own push subscription');
select tests.throws($$insert into public.push_subscriptions (profile_id, endpoint, p256dh, auth)
  values ('00000000-0000-4000-8000-000000000006', 'https://push.example.com/x', 'k', 'a')$$);
select tests.throws($$select * from public.notification_outbox$$);
select tests.throws($$select * from public.push_recipients('20000000-0000-4000-8000-000000000001')$$);
select tests.throws($$select public.publish_scheduled_posts()$$);
select tests.throws($$select public.request_push_dispatch()$$);
-- Can hide own comment, not someone else's.
select public.set_comment_hidden('30000000-0000-4000-8000-000000000001', true);
select tests.eq((select count(*) from public.post_comments where id = '30000000-0000-4000-8000-000000000001'),
  1::bigint, 'writer still sees own hidden comment');
select tests.logout();

select tests.login('00000000-0000-4000-8000-000000000006');
select tests.eq((select count(*) from public.post_comments where id = '30000000-0000-4000-8000-000000000001'),
  0::bigint, 'others do not see a hidden comment');
select tests.throws($$select public.set_comment_hidden((select id from public.post_comments limit 1), true)$$);
select public.save_push_subscription('https://push.example.com/member2', 'key', 'auth');
select tests.logout();

-- Advisor (viewer): reads but can't react or comment.
select tests.login('00000000-0000-4000-8000-000000000007');
select tests.eq((select count(*) from public.posts where id::text like '20000000-%'), 1::bigint, 'advisor reads member posts');
select tests.throws($$insert into public.post_reactions (post_id, profile_id, type)
  values ('20000000-0000-4000-8000-000000000001', auth.uid(), 'like')$$);
select tests.throws($$insert into public.post_comments (post_id, profile_id, body)
  values ('20000000-0000-4000-8000-000000000001', auth.uid(), 'x')$$);
select tests.logout();

-- Trainer: not exco, can't post or see exco posts.
select tests.login('00000000-0000-4000-8000-000000000004');
select tests.throws($$insert into public.posts (author_id, body) values (auth.uid(), 'x')$$);
select tests.eq((select count(*) from public.posts where audience = 'exco'), 0::bigint, 'trainer cannot see exco posts');
select tests.logout();

-- Pending: nothing.
select tests.login('00000000-0000-4000-8000-000000000008');
select tests.eq((select count(*) from public.posts), 0::bigint, 'pending sees no posts');
select tests.logout();

-- ---------------------------------------------------------------------------
-- Exco_admin moderation; another exco can't edit someone else's post
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000002');
select tests.eq((select count(*) from public.posts where id::text like '20000000-%'), 4::bigint,
  'exco_admin sees all posts including drafts and scheduled');
select tests.rows($$update public.posts set pinned = true where id = '20000000-0000-4000-8000-000000000001'$$, 1);
select tests.rows($$update public.posts set hidden = true where id = '20000000-0000-4000-8000-000000000002'$$, 1);
select tests.logout();

select tests.login('00000000-0000-4000-8000-000000000003');
select tests.eq((select count(*) from public.posts where id = '20000000-0000-4000-8000-000000000002'), 1::bigint,
  'author still sees own hidden post');
select tests.logout();

-- Recipients: everyone subscribed and active except the author; exco posts only to exco.
select tests.eq((select count(*) from public.push_recipients('20000000-0000-4000-8000-000000000001')), 2::bigint,
  'all-members post goes to both subscribed members');
select tests.eq((select count(*) from public.push_recipients('20000000-0000-4000-8000-000000000002')), 0::bigint,
  'exco post goes to no ordinary member');

-- Scheduled publishing.
update public.posts set publish_at = now() - interval '1 minute' where id = '20000000-0000-4000-8000-000000000004';
select public.publish_scheduled_posts();
select tests.eq((select status from public.posts where id = '20000000-0000-4000-8000-000000000004'),
  'published'::public.post_status, 'cron publishes due scheduled posts');
select tests.eq((select count(*) from public.notification_outbox where post_id = '20000000-0000-4000-8000-000000000004'),
  1::bigint, 'scheduled post queued for push when published');

-- Storage: a member can't upload into a post folder.
select tests.login('00000000-0000-4000-8000-000000000005');
select tests.throws($$insert into storage.objects (bucket_id, name, owner_id)
  values ('post-media', '20000000-0000-4000-8000-000000000001/evil.webp', auth.uid()::text)$$);
select tests.eq((select count(*) from storage.objects where bucket_id = 'post-media'
                 and name like '20000000-0000-4000-8000-000000000002/%'), 0::bigint, 'no access to exco post photos');
select tests.logout();
select tests.login('00000000-0000-4000-8000-000000000003');
select tests.rows($$insert into storage.objects (bucket_id, name, owner_id)
  values ('post-media', '20000000-0000-4000-8000-000000000001/ok.webp', auth.uid()::text)$$, 1);
select tests.logout();

-- Signed-out: nothing.
set local role anon;
select tests.throws($$select * from public.posts$$);
select tests.throws($$select public.member_cards(array['00000000-0000-4000-8000-000000000005'::uuid])$$);
reset role;

select 'phase3_feed: all tests passed' as result;

rollback;
