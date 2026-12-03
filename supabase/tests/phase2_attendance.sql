-- Phase 2 tests: sessions, QR check-in, attendance, points ledger.
-- Runs in one transaction and ROLLS BACK (nothing is kept). Run: npm run test:db
--
-- Note: inside one transaction now() doesn't move, so the "current QR window" is
-- fixed for the whole file. Expired codes are simulated with an older window.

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

-- A valid QR payload for a session, for any window offset (0 = now, -1 = previous ...).
-- Runs as the database owner because only the database can read qr_secret.
create function tests.qr(p_session uuid, p_offset int default 0) returns text
language sql security definer set search_path = '' as $$
  select p_session::text || '.' || (public.qr_window() + p_offset) || '.'
         || public.qr_signature(p_session, public.qr_window() + p_offset, s.qr_secret)
  from public.class_sessions s where s.id = p_session;
$$;

-- Net points for one member (owner view, ignores RLS).
create function tests.net(p_uid uuid) returns int
language sql security definer set search_path = '' as $$
  select coalesce(sum(points), 0)::int from public.points_ledger where profile_id = p_uid;
$$;

-- Number of ledger entries for one member (owner view, ignores RLS).
create function tests.entries(p_uid uuid) returns bigint
language sql security definer set search_path = '' as $$
  select count(*) from public.points_ledger where profile_id = p_uid;
$$;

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

update public.profiles
set status = 'active', pdpa_consent_at = now(), joined_at = now() - interval '30 days'
where email like '%@test.local' and email <> 'pending@test.local';
update public.profiles set permission_level = 'super_admin' where email = 'su@test.local';
update public.profiles set permission_level = 'trainer' where email = 'trainer@test.local';
update public.profiles set permission_level = 'viewer' where email = 'advisor@test.local';
insert into public.title_assignments (profile_id, title_id, term_id)
select '00000000-0000-4000-8000-000000000002', id, public.current_term_id() from public.titles where name_ms = 'Setiausaha';
insert into public.title_assignments (profile_id, title_id, term_id)
select '00000000-0000-4000-8000-000000000003', id, public.current_term_id() from public.titles where name_ms = 'Bendahari';

-- Test sessions, placed relative to "now" in Malaysia time.
create function tests.session_at(p_id uuid, p_start timestamptz, p_status public.session_status)
returns void language sql security definer set search_path = '' as $$
  insert into public.class_sessions (id, term_id, date, start_time, end_time, venue, kind, status)
  values (p_id, public.current_term_id(),
          (p_start at time zone 'Asia/Kuala_Lumpur')::date,
          (p_start at time zone 'Asia/Kuala_Lumpur')::time,
          ((p_start + interval '2 hours') at time zone 'Asia/Kuala_Lumpur')::time,
          'Test venue', 'extra', p_status);
$$;
-- A: starts in 10 minutes (check-in = present)
select tests.session_at('10000000-0000-4000-8000-00000000000a', now() + interval '10 minutes', 'open');
-- B: started 10 minutes ago (check-in = late)
select tests.session_at('10000000-0000-4000-8000-00000000000b', now() - interval '10 minutes', 'open');
-- C: starts in 1 hour, not opened yet
select tests.session_at('10000000-0000-4000-8000-00000000000c', now() + interval '1 hour', 'scheduled');
-- D: started 90 minutes ago, still open (check-in window over)
select tests.session_at('10000000-0000-4000-8000-00000000000d', now() - interval '90 minutes', 'open');
-- E: ended in the past but still open (for auto-close)
select tests.session_at('10000000-0000-4000-8000-00000000000e', now() - interval '3 hours', 'open');

select tests.eq((select ends_at - starts_at from public.class_sessions
                 where id = '10000000-0000-4000-8000-00000000000a'), interval '2 hours',
  'ends_at is 2 hours after starts_at (also across midnight)');

-- ---------------------------------------------------------------------------
-- Signed-out visitors can't call anything.
-- ---------------------------------------------------------------------------
set local role anon;
select tests.throws($$select public.check_in('x')$$);
select tests.throws($$select public.session_qr('10000000-0000-4000-8000-00000000000a')$$);
select tests.throws($$select * from public.attendance$$);
select tests.throws($$select * from public.points_ledger$$);
reset role;

-- ---------------------------------------------------------------------------
-- Ordinary member
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000005');
select tests.eq(public.can_run_sessions(), false, 'member cannot run sessions');
select tests.eq((select count(*) > 0 from public.class_sessions), true, 'member reads the schedule');
select tests.throws($$select qr_secret from public.class_sessions$$);
select tests.throws($$select * from public.class_sessions$$);
select tests.throws($$select public.session_qr('10000000-0000-4000-8000-00000000000a')$$);
select tests.throws($$select public.open_session('10000000-0000-4000-8000-00000000000c')$$);
select tests.throws($$select public.close_session('10000000-0000-4000-8000-00000000000a')$$);
select tests.throws($$select public.cancel_session('10000000-0000-4000-8000-00000000000a', 'x')$$);
select tests.throws($$select public.mark_attendance('10000000-0000-4000-8000-00000000000a', auth.uid(), 'present')$$);
select tests.throws($$select public.create_extra_session(public.myt_today() + 1, '20:00', '22:00', 'x')$$);
select tests.throws($$select public.manual_adjust('00000000-0000-4000-8000-000000000006', 5, 'x')$$);
select tests.throws($$select public.generate_class_sessions(14)$$);
select tests.throws($$select public.award_class_points(gen_random_uuid())$$);
select tests.throws($$select public.auto_close_sessions()$$);
select tests.throws($$insert into public.attendance (session_id, profile_id, status, method)
  values ('10000000-0000-4000-8000-00000000000a', auth.uid(), 'present', 'qr')$$);
select tests.throws($$insert into public.points_ledger (profile_id, points, source_type) values (auth.uid(), 100, 'manual')$$);
select tests.rows($$update public.point_rules set points = 100$$, 0);

-- QR check-in
select tests.eq((public.check_in(tests.qr('10000000-0000-4000-8000-00000000000a')) ->> 'status'), 'present',
  'valid QR before start = present');
select tests.eq(tests.net('00000000-0000-4000-8000-000000000005'), 2, 'present earns 2 points');
select tests.eq((public.check_in(tests.qr('10000000-0000-4000-8000-00000000000a', -1)) ->> 'already'), 'true',
  'second scan (previous window, still valid) = already checked in');
select tests.eq((select count(*) from public.attendance where session_id = '10000000-0000-4000-8000-00000000000a'),
  1::bigint, 'double scan creates one attendance record');
select tests.eq((select count(*) from public.points_ledger where profile_id = auth.uid()), 1::bigint,
  'double scan creates one ledger entry');
select tests.eq((public.check_in(tests.qr('10000000-0000-4000-8000-00000000000b', -2)) ->> 'error'), 'qr_expired',
  'a QR older than 60 s (screenshot) is rejected');
select tests.eq((public.check_in(tests.qr('10000000-0000-4000-8000-00000000000b', 1)) ->> 'error'), 'qr_expired',
  'a QR from the future is rejected');
select tests.eq((public.check_in(left(tests.qr('10000000-0000-4000-8000-00000000000b'), 50) || repeat('0', 20)) ->> 'error'),
  'qr_invalid', 'forged signature is rejected');
select tests.eq((public.check_in('hello') ->> 'error'), 'qr_invalid', 'garbage is rejected');
select tests.eq((public.check_in('') ->> 'error'), 'qr_invalid', 'empty payload is rejected');
select tests.eq((public.check_in(tests.qr('10000000-0000-4000-8000-00000000000c')) ->> 'error'), 'session_not_open',
  'session not opened yet');
select tests.eq((public.check_in(tests.qr('10000000-0000-4000-8000-00000000000d')) ->> 'error'), 'outside_window',
  'too late to check in');
select tests.eq((select count(*) from public.points_ledger), 1::bigint, 'member sees only own ledger');
select tests.logout();

-- Late check-in
select tests.login('00000000-0000-4000-8000-000000000006');
select tests.eq((public.check_in(tests.qr('10000000-0000-4000-8000-00000000000b')) ->> 'status'), 'late',
  'valid QR after start = late');
select tests.eq(tests.net('00000000-0000-4000-8000-000000000006'), 1, 'late earns 1 point');
-- Rate limit: 10 attempts a minute.
do $$
declare r json;
begin
  for i in 1..12 loop r := public.check_in('nope'); end loop;
  if r ->> 'error' <> 'rate_limited' then
    raise exception 'FAIL rate limit: expected rate_limited, got %', r;
  end if;
end $$;
select tests.logout();

-- Pending users can't check in.
select tests.login('00000000-0000-4000-8000-000000000008');
select tests.eq((public.check_in(tests.qr('10000000-0000-4000-8000-00000000000a')) ->> 'error'), 'not_active',
  'pending member cannot check in');
select tests.logout();

-- ---------------------------------------------------------------------------
-- Exco (Bendahari): strict spec, cannot run sessions (D-022)
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000003');
select tests.eq(public.can_run_sessions(), false, 'plain exco cannot run sessions');
select tests.throws($$select public.session_qr('10000000-0000-4000-8000-00000000000a')$$);
select tests.throws($$select public.open_session('10000000-0000-4000-8000-00000000000c')$$);
select tests.eq((select count(*) from public.attendance where profile_id <> auth.uid()), 0::bigint,
  'plain exco cannot read others'' attendance');
select tests.logout();

-- ---------------------------------------------------------------------------
-- Trainer: QR, open, manual marking, close, cancel
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000004');
select tests.eq(public.can_run_sessions(), true, 'trainer runs sessions');
select tests.eq((public.session_qr('10000000-0000-4000-8000-00000000000a') ->> 'token'),
  tests.qr('10000000-0000-4000-8000-00000000000a'), 'trainer gets the current QR token');
select tests.eq((public.session_qr('10000000-0000-4000-8000-00000000000a') ->> 'checked_in')::int, 1,
  'QR screen counts check-ins');
select public.open_session('10000000-0000-4000-8000-00000000000c');
select tests.eq((select status from public.class_sessions where id = '10000000-0000-4000-8000-00000000000c'),
  'open'::public.session_status, 'trainer opens a session');
select tests.eq((select count(*) > 1 from public.attendance), true, 'trainer reads everyone''s attendance');

-- Changing a status posts reversal + new entry, never an edit.
select tests.throws($$select public.mark_attendance('10000000-0000-4000-8000-00000000000a',
  '00000000-0000-4000-8000-000000000005', 'excused')$$, 'P0001');
select public.mark_attendance('10000000-0000-4000-8000-00000000000a',
  '00000000-0000-4000-8000-000000000005', 'excused', 'Peperiksaan');
select tests.eq(tests.net('00000000-0000-4000-8000-000000000005'), 0, 'excused: points reversed to 0');
select public.mark_attendance('10000000-0000-4000-8000-00000000000a',
  '00000000-0000-4000-8000-000000000005', 'present');
select tests.eq(tests.net('00000000-0000-4000-8000-000000000005'), 2, 'present again: 2 points');
select public.mark_attendance('10000000-0000-4000-8000-00000000000a',
  '00000000-0000-4000-8000-000000000005', 'present');
select tests.eq(tests.entries('00000000-0000-4000-8000-000000000005'), 3::bigint,
  'ledger: +2, reversal -2, +2 (marking the same status again adds nothing)');

-- Close: everyone else active is absent (not the advisor, not pending).
select public.close_session('10000000-0000-4000-8000-00000000000a');
select tests.eq((select status from public.attendance
                 where session_id = '10000000-0000-4000-8000-00000000000a'
                   and profile_id = '00000000-0000-4000-8000-000000000006'),
  'absent'::public.attendance_status, 'close marks non-attenders absent');
select tests.eq((select count(*) from public.attendance
                 where session_id = '10000000-0000-4000-8000-00000000000a'
                   and profile_id in ('00000000-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000008')),
  0::bigint, 'advisors and pending users are not marked absent');
select tests.throws($$select public.close_session('10000000-0000-4000-8000-00000000000a')$$, 'P0001');

-- Cancel: late check-in on B is reversed.
select tests.throws($$select public.cancel_session('10000000-0000-4000-8000-00000000000b', ' ')$$, 'P0001');
select public.cancel_session('10000000-0000-4000-8000-00000000000b', 'Hujan lebat');
select tests.eq(tests.net('00000000-0000-4000-8000-000000000006'), 0, 'cancelling reverses points');
select tests.logout();

-- Auto-close (pg_cron job) closes sessions past their end.
select public.auto_close_sessions();
select tests.eq((select status from public.class_sessions where id = '10000000-0000-4000-8000-00000000000e'),
  'closed'::public.session_status, 'auto-close closes ended sessions');

-- ---------------------------------------------------------------------------
-- Summaries
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000005');
select tests.eq((select attendance_pct from public.attendance_summary
                 where term_id = public.current_term_id()), 50.0,
  'member1: present at A, absent at auto-closed E = 50%');
select tests.eq((select count(*) from public.attendance_summary), 1::bigint, 'summary shows only own row');
select tests.eq((select term_total from public.member_points_summary), 2, 'member1 term total');
select tests.eq((select class_total from public.member_points_summary), 2, 'member1 class total');
select tests.logout();

-- Excused does not reduce the percentage.
select tests.login('00000000-0000-4000-8000-000000000004');
select public.mark_attendance('10000000-0000-4000-8000-00000000000e',
  '00000000-0000-4000-8000-000000000005', 'excused', 'Sakit');
select tests.logout();
select tests.login('00000000-0000-4000-8000-000000000005');
select tests.eq((select attendance_pct from public.attendance_summary
                 where term_id = public.current_term_id()), 100.0, 'excused sessions are left out of %');
select tests.eq((select current_streak from public.attendance_summary
                 where term_id = public.current_term_id()), 1, 'streak counts present sessions since last absence');
select tests.logout();

-- ---------------------------------------------------------------------------
-- Manual adjust / reverse / append-only
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000002');
select public.manual_adjust('00000000-0000-4000-8000-000000000006', 5, 'Bantu susun gelanggang');
select tests.eq(tests.net('00000000-0000-4000-8000-000000000006'), 5, 'exco_admin adds points by hand');
select tests.throws($$select public.manual_adjust(auth.uid(), 5, 'x')$$);
select tests.throws($$select public.manual_adjust('00000000-0000-4000-8000-000000000006', 500, 'x')$$, 'P0001');
select tests.throws($$select public.reverse_entry((select id from public.points_ledger
  where source_type = 'manual' limit 1), 'x')$$);
select tests.eq((select count(*) > 3 from public.points_ledger), true, 'exco_admin reads all ledger entries');
select tests.logout();

select tests.login('00000000-0000-4000-8000-000000000001');
select public.reverse_entry((select id from public.points_ledger where source_type = 'manual'
  and profile_id = '00000000-0000-4000-8000-000000000006'), 'Salah ahli');
select tests.eq(tests.net('00000000-0000-4000-8000-000000000006'), 0, 'super_admin reverses an entry');
select tests.throws($$select public.reverse_entry((select id from public.points_ledger where source_type = 'manual'
  and profile_id = '00000000-0000-4000-8000-000000000006'), 'again')$$, 'P0001');
select tests.rows($$update public.point_rules set points = 3 where activity_key = 'class_present'$$, 1);
select tests.logout();

-- Not even the database owner can change or delete ledger rows.
select tests.throws($$update public.points_ledger set points = 999$$);
select tests.throws($$delete from public.points_ledger$$);

select tests.eq((select count(*) > 0 from public.audit_log where table_name = 'points_ledger'), true,
  'ledger entries are in the audit log');

select 'phase2_attendance: all tests passed' as result;

rollback;
