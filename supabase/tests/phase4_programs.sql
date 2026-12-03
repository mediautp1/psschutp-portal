-- Phase 4 tests: programs, Project Directors, approvals, performances,
-- leaderboard and points statements.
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



-- Net points for one member (owner view, ignores RLS).
create function tests.net(p_uid uuid) returns int
language sql security definer set search_path = '' as $$
  select coalesce(sum(points), 0)::int from public.points_ledger where profile_id = p_uid;
$$;

grant execute on all functions in schema tests to authenticated, anon;

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-000000000001', 'su@test.local',         '{"full_name":"Super Admin"}'),
  ('00000000-0000-4000-8000-000000000002', 'secretary@test.local',  '{"full_name":"Setiausaha"}'),
  ('00000000-0000-4000-8000-000000000003', 'treasurer@test.local',  '{"full_name":"Bendahari"}'),
  ('00000000-0000-4000-8000-000000000004', 'trainer@test.local',    '{"full_name":"Jurulatih"}'),
  ('00000000-0000-4000-8000-000000000005', 'pd@test.local',         '{"full_name":"Pengarah"}'),
  ('00000000-0000-4000-8000-000000000006', 'member2@test.local',    '{"full_name":"Ahli Dua"}'),
  ('00000000-0000-4000-8000-000000000007', 'member3@test.local',    '{"full_name":"Ahli Tiga"}'),
  ('00000000-0000-4000-8000-000000000008', 'advisor@test.local',    '{"full_name":"Penasihat"}'),
  ('00000000-0000-4000-8000-000000000009', 'vp@test.local',         '{"full_name":"Naib YDP"}');
update public.profiles set status = 'active', pdpa_consent_at = now(), year_of_study = 2
where email like '%@test.local';
update public.profiles set permission_level = 'super_admin' where email = 'su@test.local';
update public.profiles set permission_level = 'trainer' where email = 'trainer@test.local';
update public.profiles set permission_level = 'viewer' where email = 'advisor@test.local';
update public.profiles set leaderboard_opt_out = true, year_of_study = 3 where email = 'member3@test.local';
insert into public.title_assignments (profile_id, title_id, term_id)
select '00000000-0000-4000-8000-000000000002', id, public.current_term_id() from public.titles where name_ms = 'Setiausaha';
insert into public.title_assignments (profile_id, title_id, term_id)
select '00000000-0000-4000-8000-000000000009', id, public.current_term_id() from public.titles where name_ms = 'Naib Yang Dipertua';
insert into public.title_assignments (profile_id, title_id, term_id)
select '00000000-0000-4000-8000-000000000003', id, public.current_term_id() from public.titles where name_ms = 'Bendahari';

-- ---------------------------------------------------------------------------
-- Exco creates programs; the director row appears by itself
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000003');
select tests.rows($$insert into public.programs (id, name, start_date, end_date, director_id, created_by)
  values ('40000000-0000-4000-8000-000000000001', 'Karnival Silat', '2026-12-01', '2026-12-02',
          '00000000-0000-4000-8000-000000000005', auth.uid())$$, 1);
select tests.rows($$insert into public.programs (id, name, start_date, end_date, director_id, created_by)
  values ('40000000-0000-4000-8000-000000000002', 'Program Lain', '2026-12-05', '2026-12-05',
          '00000000-0000-4000-8000-000000000006', auth.uid())$$, 1);
select tests.logout();
select tests.eq((select role_key from public.program_roles
                 where program_id = '40000000-0000-4000-8000-000000000001'
                   and profile_id = '00000000-0000-4000-8000-000000000005'), 'prog_director',
  'director row created automatically');

-- Members can't create programs.
select tests.login('00000000-0000-4000-8000-000000000006');
select tests.throws($$insert into public.programs (name, start_date, end_date, director_id, created_by)
  values ('x', '2026-12-01', '2026-12-01', auth.uid(), auth.uid())$$);
select tests.logout();

-- ---------------------------------------------------------------------------
-- Project Director (a plain member) manages their own program only
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000005');
select tests.eq(public.is_program_director('40000000-0000-4000-8000-000000000001'), true, 'PD recognised');
select tests.rows($$insert into public.program_roles (program_id, profile_id, role_key, effort)
  values ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000006', 'prog_committee', 'exceeded')$$, 1);
select tests.rows($$insert into public.program_roles (program_id, profile_id, role_key, effort)
  values ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000007', 'prog_volunteer', 'below')$$, 1);
select tests.throws($$insert into public.program_roles (program_id, profile_id, role_key)
  values ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000009', 'prog_director')$$, 'P0001');
select tests.throws($$insert into public.program_roles (program_id, profile_id, role_key)
  values ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000009', 'perf_lead')$$, 'P0001');
select tests.throws($$update public.program_roles set effort = 'exceeded' where profile_id = auth.uid()$$, 'P0001');
select tests.throws($$delete from public.program_roles where profile_id = auth.uid()$$, 'P0001');
-- PD cannot edit other programs.
select tests.throws($$insert into public.program_roles (program_id, profile_id, role_key)
  values ('40000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000007', 'prog_volunteer')$$);
select tests.rows($$update public.program_roles set effort = 'below'
  where program_id = '40000000-0000-4000-8000-000000000002'$$, 0);
select tests.rows($$update public.programs set name = 'Hack'$$, 0);
-- Program-audience post by the PD.
select tests.rows($$insert into public.posts (id, author_id, body, audience, program_id, status)
  values ('41000000-0000-4000-8000-000000000001', auth.uid(), 'Mesyuarat AJK', 'program',
          '40000000-0000-4000-8000-000000000001', 'published')$$, 1);
select tests.throws($$insert into public.posts (author_id, body, audience, program_id, status)
  values (auth.uid(), 'x', 'program', '40000000-0000-4000-8000-000000000002', 'published')$$);
select tests.throws($$insert into public.posts (author_id, body, audience, status) values (auth.uid(), 'x', 'all', 'published')$$);
select public.submit_program('40000000-0000-4000-8000-000000000001');
-- Locked after submitting.
select tests.throws($$insert into public.program_roles (program_id, profile_id, role_key)
  values ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000009', 'prog_volunteer')$$, 'P0001');
-- PD cannot approve own program (not exco_admin either).
select tests.throws($$select public.approve_program('40000000-0000-4000-8000-000000000001')$$);
select tests.logout();

-- Program post visibility.
select tests.login('00000000-0000-4000-8000-000000000006');
select tests.eq((select count(*) from public.posts where id = '41000000-0000-4000-8000-000000000001'), 1::bigint,
  'program member sees the program post');
select tests.logout();
select tests.login('00000000-0000-4000-8000-000000000004');
select tests.eq((select count(*) from public.posts where id = '41000000-0000-4000-8000-000000000001'), 0::bigint,
  'someone outside the program does not');
select tests.logout();

-- ---------------------------------------------------------------------------
-- Approval: the approver must not be the submitter or director
-- ---------------------------------------------------------------------------
-- An exco_admin who is the director can't approve: make program 2's director an
-- exco_admin by title (vp) and submit it as treasurer.
select tests.login('00000000-0000-4000-8000-000000000003');
update public.programs set director_id = '00000000-0000-4000-8000-000000000009'
where id = '40000000-0000-4000-8000-000000000002';
select public.submit_program('40000000-0000-4000-8000-000000000002');
select tests.logout();
select tests.login('00000000-0000-4000-8000-000000000009');
select tests.throws($$select public.approve_program('40000000-0000-4000-8000-000000000002')$$);
select tests.logout();

select tests.login('00000000-0000-4000-8000-000000000002');
-- Approver adjusts the director's effort, then approves.
select public.review_set_effort((select id from public.program_roles
  where program_id = '40000000-0000-4000-8000-000000000001' and profile_id = '00000000-0000-4000-8000-000000000005'), 'exceeded');
select tests.eq(public.approve_program('40000000-0000-4000-8000-000000000001', 'Tahniah'), 23 + 9 + 1,
  'points: director 20+3, committee 6+3, volunteer 3-2');
select tests.eq(tests.net('00000000-0000-4000-8000-000000000005'), 23, 'director points posted');
select tests.eq(tests.net('00000000-0000-4000-8000-000000000006'), 9, 'committee (exceeded) points posted');
select tests.eq(tests.net('00000000-0000-4000-8000-000000000007'), 1, 'volunteer (below) points posted');
select tests.throws($$select public.approve_program('40000000-0000-4000-8000-000000000001')$$, 'P0001');
select tests.throws($$select public.reverse_program('40000000-0000-4000-8000-000000000001', 'x')$$);
select tests.logout();

-- Approved program can't be edited by anyone, even exco.
select tests.login('00000000-0000-4000-8000-000000000003');
select tests.rows($$update public.programs set name = 'Ubah' where id = '40000000-0000-4000-8000-000000000001'$$, 0);
select tests.throws($$update public.program_roles set effort = 'exceeded'
  where program_id = '40000000-0000-4000-8000-000000000001' and profile_id = '00000000-0000-4000-8000-000000000007'$$, 'P0001');
select tests.logout();

-- Notifications were queued for each person; members can't read the queue.
select tests.eq((select count(*) from public.member_notifications
                 where profile_id::text like '00000000-0000-4000-8000-00000000000%'), 3::bigint,
  'approval notifies director and members');
select tests.login('00000000-0000-4000-8000-000000000006');
select tests.throws($$select * from public.member_notifications$$);
select tests.logout();

-- super_admin reverses: points back to 0, program editable again.
select tests.login('00000000-0000-4000-8000-000000000001');
select public.reverse_program('40000000-0000-4000-8000-000000000001', 'Peranan salah');
select tests.logout();
select tests.eq(tests.net('00000000-0000-4000-8000-000000000005'), 0, 'reversal takes points back');
select tests.eq((select status from public.programs where id = '40000000-0000-4000-8000-000000000001'),
  'active'::public.review_status, 'reversed program is editable again');

-- Return with note.
select tests.login('00000000-0000-4000-8000-000000000002');
select tests.throws($$select public.return_program('40000000-0000-4000-8000-000000000002', ' ')$$, 'P0001');
select public.return_program('40000000-0000-4000-8000-000000000002', 'Lengkapkan senarai AJK');
select tests.eq((select status from public.programs where id = '40000000-0000-4000-8000-000000000002'),
  'active'::public.review_status, 'returned program is editable');
select tests.logout();

-- ---------------------------------------------------------------------------
-- Performances: placing bonus once per participant (lead/performer only)
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000006');
select tests.throws($$insert into public.performances (name, date, created_by) values ('x', '2026-12-01', auth.uid())$$);
select tests.logout();

select tests.login('00000000-0000-4000-8000-000000000004');
select tests.rows($$insert into public.performances (id, name, date, type, "placing", created_by)
  values ('42000000-0000-4000-8000-000000000001', 'Pertandingan Silat', '2026-11-20', 'pertandingan', 1, auth.uid())$$, 1);
select tests.rows($$insert into public.performance_participants (performance_id, profile_id, part) values
  ('42000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'lead'),
  ('42000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000006', 'performer'),
  ('42000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000007', 'crew')$$, 3);
select tests.throws($$insert into public.performance_participants (performance_id, profile_id, part)
  values ('42000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'reserve')$$, '23505');
select public.submit_performance('42000000-0000-4000-8000-000000000001');
select tests.rows($$update public.performances set "placing" = 2 where id = '42000000-0000-4000-8000-000000000001'$$, 0);
select tests.logout();

-- Not visible to members until approved.
select tests.login('00000000-0000-4000-8000-000000000006');
select tests.eq((select count(*) from public.performances), 0::bigint, 'members only see approved performances');
select tests.logout();

select tests.login('00000000-0000-4000-8000-000000000002');
select tests.eq(public.approve_performance('42000000-0000-4000-8000-000000000001'), (15 + 15) + (10 + 15) + 5,
  'performance total: lead+1st, performer+1st, crew (no bonus)');
select tests.logout();
select tests.eq((select count(*) from public.points_ledger where source_type = 'bonus'
                 and source_id = '42000000-0000-4000-8000-000000000001'), 2::bigint,
  'placing bonus once per lead/performer, none for crew');
-- (member3's program point was reversed above, so only the crew points remain.)
select tests.eq(tests.net('00000000-0000-4000-8000-000000000007'), 5, 'crew gets part points only');

select tests.login('00000000-0000-4000-8000-000000000006');
select tests.eq((select count(*) from public.performances), 1::bigint, 'approved performance visible in portfolio');
select tests.logout();

-- The submitter can't approve their own performance.
select tests.login('00000000-0000-4000-8000-000000000002');
select tests.rows($$insert into public.performances (id, name, date, created_by)
  values ('42000000-0000-4000-8000-000000000002', 'Demo', '2026-11-25', auth.uid())$$, 1);
select tests.rows($$insert into public.performance_participants (performance_id, profile_id, part)
  values ('42000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000006', 'performer')$$, 1);
select public.submit_performance('42000000-0000-4000-8000-000000000002');
select tests.throws($$select public.approve_performance('42000000-0000-4000-8000-000000000002')$$);
select tests.logout();

-- ---------------------------------------------------------------------------
-- Leaderboard
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000006');
select tests.eq((select count(*) from public.leaderboard() where full_name = 'Ahli Tiga'), 0::bigint,
  'opted-out member has no name on the leaderboard');
select tests.eq((select count(*) from public.leaderboard() where full_name is null and points = 5), 1::bigint,
  'opted-out member still ranked as anonymous');
select tests.eq((select is_me from public.leaderboard() where profile_id = auth.uid()), true, 'own row always shown');
select tests.eq((select count(*) from public.leaderboard(false, null, 1) where is_me), 1::bigint,
  'own row shown even outside the top of the list');
select tests.eq((select count(*) from public.leaderboard(false, 3::smallint) where is_me), 0::bigint,
  'a year filter only lists that year');
select tests.eq((select count(*) from public.leaderboard() where full_name = 'Penasihat'), 0::bigint,
  'advisors are not on the leaderboard');
select tests.logout();

-- ---------------------------------------------------------------------------
-- Points statement + public verification
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000006');
create temp table stmt as select * from public.issue_points_statement();
select tests.eq((select lifetime_total from stmt), tests.net('00000000-0000-4000-8000-000000000006'),
  'statement snapshot matches ledger');
select tests.eq((select signed_by from stmt), 'Setiausaha', 'signed by the current Setiausaha');
select tests.eq((select count(*) from public.points_statements), 1::bigint, 'member sees own statements');
select set_config('tests.statement_id', (select id from stmt)::text, true);
select tests.logout();
select tests.login('00000000-0000-4000-8000-000000000007');
select tests.eq((select count(*) from public.points_statements), 0::bigint, 'others cannot list it');
select tests.logout();
set local role anon;
select tests.eq((select member_name from public.verify_points_statement(current_setting('tests.statement_id')::uuid)), 'Ahli Dua',
  'anyone with the link can verify');
select tests.eq((select count(*) from public.verify_points_statement(gen_random_uuid())), 0::bigint,
  'unknown statement id: nothing');
select tests.throws($$select * from public.points_statements$$);
select tests.throws($$select public.leaderboard()$$);
reset role;

select 'phase4_programs: all tests passed' as result;

rollback;
