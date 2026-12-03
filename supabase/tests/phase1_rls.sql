-- Phase 1 Row-Level Security tests.
--
-- Pretends to be each kind of user and checks what they can and cannot do.
-- Everything runs inside one transaction that is ROLLED BACK at the end, so the
-- fake users and changes never stay in the database (D-013).
--
-- Run: npm run test:db
-- Success: the last line printed is "phase1_rls: all tests passed".
-- Failure: the run stops with an error that names the failing check.

begin;

-- ---------------------------------------------------------------------------
-- Test helpers (live only inside this transaction)
-- ---------------------------------------------------------------------------
create schema tests;
grant usage on schema tests to authenticated, anon;

-- Act as a signed-in user.
create function tests.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

-- Back to the database owner (to set up fixtures or check results).
create function tests.logout() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
end $$;

-- The statement must fail with the given SQLSTATE (42501 = not allowed).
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

-- The statement must succeed and touch exactly p_rows rows.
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
-- Fixtures: fake auth users (the sign-up trigger creates their profiles)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-000000000001', 'su@test.local',        '{"full_name":"Super Admin"}'),
  ('00000000-0000-4000-8000-000000000002', 'secretary@test.local', '{"full_name":"Setiausaha"}'),
  ('00000000-0000-4000-8000-000000000003', 'treasurer@test.local', '{"full_name":"Bendahari"}'),
  ('00000000-0000-4000-8000-000000000004', 'trainer@test.local',   '{"name":"Jurulatih"}'),
  ('00000000-0000-4000-8000-000000000005', 'member1@test.local',   '{"full_name":"Ahli Satu","avatar_url":"https://example.com/a.png"}'),
  ('00000000-0000-4000-8000-000000000006', 'member2@test.local',   '{"full_name":"Ahli Dua"}'),
  ('00000000-0000-4000-8000-000000000007', 'pending1@test.local',  '{"full_name":"Menunggu Satu"}'),
  ('00000000-0000-4000-8000-000000000008', 'pending2@test.local',  '{"full_name":"Menunggu Dua"}'),
  ('00000000-0000-4000-8000-000000000009', 'suspended@test.local', '{"full_name":"Digantung"}');

-- Sign-up trigger: every new user is a pending member with the Google name/picture.
select tests.eq((select count(*) from public.profiles where email like '%@test.local'), 9::bigint,
  'sign-up trigger creates a profile per user');
select tests.eq((select count(*) from public.profiles
                 where email like '%@test.local' and (status <> 'pending' or permission_level <> 'member')),
  0::bigint, 'new users start pending members');
select tests.eq((select full_name from public.profiles where email = 'trainer@test.local'), 'Jurulatih',
  'name copied from "name" metadata');
select tests.eq((select avatar_url from public.profiles where email = 'member1@test.local'),
  'https://example.com/a.png', 'avatar copied from metadata');

-- Make them active, give levels/titles, complete onboarding.
update public.profiles set status = 'active', pdpa_consent_at = now(), phone = '+60123456789'
where email like '%@test.local' and email not like 'pending%';
update public.profiles set status = 'suspended' where email = 'suspended@test.local';
update public.profiles set permission_level = 'super_admin' where email = 'su@test.local';
update public.profiles set permission_level = 'trainer' where email = 'trainer@test.local';
update public.profiles set show_phone = false where email = 'member2@test.local';
insert into public.title_assignments (profile_id, title_id, term_id)
select '00000000-0000-4000-8000-000000000002', id, public.current_term_id() from public.titles where name_ms = 'Setiausaha';
insert into public.title_assignments (profile_id, title_id, term_id)
select '00000000-0000-4000-8000-000000000003', id, public.current_term_id() from public.titles where name_ms = 'Bendahari';

-- ---------------------------------------------------------------------------
-- Signed-out visitor (anon)
-- ---------------------------------------------------------------------------
set local role anon;
select tests.throws('select * from public.profiles');
select tests.throws('select * from public.titles');
select tests.throws('select public.current_permission()');
reset role;

-- ---------------------------------------------------------------------------
-- Pending sign-up
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000007');
select tests.eq((select count(*) from public.profiles), 1::bigint, 'pending: sees only own profile');
select tests.eq((select status from public.profiles), 'pending'::public.member_status, 'pending: own status visible');
select tests.eq(public.current_permission(), null::public.permission_level, 'pending: no permission');
select tests.eq((select count(*) from public.titles), 0::bigint, 'pending: cannot read titles');
select tests.eq((select count(*) from public.directory_members()), 0::bigint, 'pending: empty directory');
select tests.throws($$select public.approve_member('00000000-0000-4000-8000-000000000007')$$);
select tests.throws($$update public.profiles set status = 'active' where id = auth.uid()$$);
select tests.logout();

-- Suspended member: same as no access.
select tests.login('00000000-0000-4000-8000-000000000009');
select tests.eq(public.current_permission(), null::public.permission_level, 'suspended: no permission');
select tests.eq((select count(*) from public.terms), 0::bigint, 'suspended: cannot read terms');
select tests.logout();

-- ---------------------------------------------------------------------------
-- Ordinary member
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000005');
select tests.eq(public.current_permission(), 'member'::public.permission_level, 'member: level');
select tests.eq((select count(*) from public.profiles), 1::bigint, 'member: sees only own profile row');
select tests.eq((select count(*) from public.titles), 15::bigint, 'member: reads titles');
select tests.eq((select count(*) from public.terms), 1::bigint, 'member: reads terms');
select tests.eq((select count(*) from public.settings), 1::bigint, 'member: reads settings');
select tests.eq((select count(*) from public.title_assignments ta join public.profiles p on p.id = ta.profile_id
                 where p.email like '%@test.local'), 0::bigint, 'member: join to profiles limited to own row');
select tests.eq((select count(*) from public.title_assignments
                 where profile_id in ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003')),
  2::bigint, 'member: reads title assignments (org chart)');
-- Directory hides pending/suspended members and private phone numbers.
select tests.eq((select count(*) from public.directory_members() where email like '%@test.local'), 6::bigint,
  'member: directory lists active onboarded members only');
select tests.eq((select phone from public.directory_members() where email = 'member2@test.local'), null::text,
  'member: phone hidden when show_phone is off');
select tests.eq((select phone from public.directory_members() where email = 'member1@test.local'), '+60123456789',
  'member: phone shown when allowed');
-- Own row: allowed columns only.
select tests.rows($$update public.profiles set phone = '+60198765432', show_phone = false where id = auth.uid()$$, 1);
select tests.throws($$update public.profiles set status = 'active' where id = auth.uid()$$);
select tests.throws($$update public.profiles set permission_level = 'super_admin' where id = auth.uid()$$);
select tests.throws($$update public.profiles set silat_level_id = null where id = auth.uid()$$);
select tests.throws($$update public.profiles set phone = '0123' where id = auth.uid()$$, '23514');
-- Other rows and other tables: no.
select tests.rows($$update public.profiles set full_name = 'x' where email = 'member2@test.local'$$, 0);
select tests.throws($$delete from public.profiles where id = auth.uid()$$);
select tests.throws($$insert into public.terms (name, start_date, end_date) values ('X', '2030-01-01', '2030-12-31')$$);
select tests.rows($$update public.titles set name_en = 'x'$$, 0);
select tests.rows($$update public.settings set default_venue = 'x'$$, 0);
select tests.throws($$insert into public.title_assignments (profile_id, title_id, term_id)
  select auth.uid(), id, public.current_term_id() from public.titles where name_ms = 'Tech Lead'$$);
select tests.eq((select count(*) from public.audit_log), 0::bigint, 'member: cannot read audit log');
select tests.throws($$insert into public.audit_log (action, table_name) values ('x', 'y')$$);
select tests.throws($$select public.approve_member('00000000-0000-4000-8000-000000000007')$$);
select tests.throws($$select public.set_base_permission('00000000-0000-4000-8000-000000000006', 'exco')$$);
select tests.throws($$select public.set_silat_level('00000000-0000-4000-8000-000000000006', null)$$);
select tests.throws($$select public.set_current_term(public.current_term_id())$$);
select tests.throws($$select public.effective_permission_of(auth.uid())$$);
select tests.logout();

-- ---------------------------------------------------------------------------
-- Trainer: can set silat level, nothing admin.
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000004');
select tests.eq(public.current_permission(), 'trainer'::public.permission_level, 'trainer: level');
select public.set_silat_level('00000000-0000-4000-8000-000000000006',
  (select id from public.silat_levels where name = 'Peringkat 2'));
select tests.throws($$select public.approve_member('00000000-0000-4000-8000-000000000007')$$);
select tests.logout();
select tests.eq((select s.name from public.profiles p join public.silat_levels s on s.id = p.silat_level_id
                 where p.email = 'member2@test.local'), 'Peringkat 2', 'trainer: silat level saved');

-- ---------------------------------------------------------------------------
-- Exco (Bendahari title): exco level from the title, still no member admin.
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000003');
select tests.eq(public.current_permission(), 'exco'::public.permission_level, 'exco: level comes from title');
select tests.eq((select count(*) from public.profiles), 1::bigint, 'exco: sees only own profile row');
select tests.throws($$select public.approve_member('00000000-0000-4000-8000-000000000007')$$);
select tests.throws($$insert into public.title_assignments (profile_id, title_id, term_id)
  select '00000000-0000-4000-8000-000000000005', id, public.current_term_id() from public.titles where name_ms = 'Ahli'$$);
select tests.logout();

-- ---------------------------------------------------------------------------
-- exco_admin (Setiausaha title): member admin, but never above their own level.
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000002');
select tests.eq(public.current_permission(), 'exco_admin'::public.permission_level, 'exco_admin: level from title');
select tests.eq((select count(*) from public.profiles where email like '%@test.local'), 9::bigint,
  'exco_admin: sees all profiles');
-- Approve / reject sign-ups.
select public.approve_member('00000000-0000-4000-8000-000000000007');
select tests.eq((select status from public.profiles where id = '00000000-0000-4000-8000-000000000007'),
  'active'::public.member_status, 'exco_admin: approve works');
select tests.throws($$select public.approve_member('00000000-0000-4000-8000-000000000007')$$, 'P0001');
select public.reject_member('00000000-0000-4000-8000-000000000008');
select tests.throws($$select public.reject_member('00000000-0000-4000-8000-000000000005')$$, 'P0001');
-- Status and level changes.
select public.set_member_status('00000000-0000-4000-8000-000000000006', 'alumni');
select tests.throws($$select public.set_member_status('00000000-0000-4000-8000-000000000006', 'pending')$$, 'P0001');
select public.set_base_permission('00000000-0000-4000-8000-000000000006', 'exco');
select tests.throws($$select public.set_base_permission('00000000-0000-4000-8000-000000000006', 'super_admin')$$);
select tests.throws($$select public.set_member_status(auth.uid(), 'suspended')$$);
select tests.throws($$select public.set_member_status('00000000-0000-4000-8000-000000000001', 'suspended')$$);
-- Titles and assignments: up to own level only.
select tests.rows($$insert into public.title_assignments (profile_id, title_id, term_id)
  select '00000000-0000-4000-8000-000000000005', id, public.current_term_id() from public.titles where name_ms = 'Jurulatih'$$, 1);
select tests.throws($$insert into public.title_assignments (profile_id, title_id, term_id)
  select '00000000-0000-4000-8000-000000000005', id, public.current_term_id() from public.titles where name_ms = 'Tech Lead'$$);
select tests.throws($$insert into public.titles (name_ms, name_en, permission_level) values ('X', 'X', 'super_admin')$$);
select tests.rows($$insert into public.titles (name_ms, name_en, permission_level) values ('Ahli Biro Latihan', 'Training Bureau Member', 'member')$$, 1);
select tests.rows($$update public.titles set permission_level = 'member' where name_ms = 'Tech Lead'$$, 0);
select tests.throws($$update public.titles set permission_level = 'super_admin' where name_ms = 'Ahli'$$);
-- Terms: create and switch only through set_current_term().
select tests.rows($$insert into public.terms (name, start_date, end_date) values ('Sesi 2027/2028', '2027-09-01', '2028-08-31')$$, 1);
select tests.throws($$update public.terms set is_current = true where name = 'Sesi 2027/2028'$$);
select tests.throws($$delete from public.terms where name = 'Sesi 2027/2028'$$);
-- Settings and audit log are super_admin only.
select tests.rows($$update public.settings set default_venue = 'x'$$, 0);
select tests.eq((select count(*) from public.audit_log), 0::bigint, 'exco_admin: cannot read audit log');
select tests.logout();

select tests.eq(public.effective_permission_of('00000000-0000-4000-8000-000000000005'),
  'trainer'::public.permission_level, 'assigned Jurulatih title raises member1 to trainer');
select tests.eq((select count(*) from auth.users where id = '00000000-0000-4000-8000-000000000008'), 0::bigint,
  'rejected sign-up is deleted');

-- ---------------------------------------------------------------------------
-- super_admin: settings, audit log, switch term.
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000001');
select tests.rows($$update public.settings set late_after_minutes = 5$$, 1);
select tests.eq((select count(*) > 0 from public.audit_log where table_name = 'profiles'
                 and row_id = '00000000-0000-4000-8000-000000000007'), true, 'super_admin: approval is in the audit log');
select tests.eq((select actor_id from public.audit_log where table_name = 'profiles'
                 and row_id = '00000000-0000-4000-8000-000000000007' order by at desc limit 1),
  '00000000-0000-4000-8000-000000000002'::uuid, 'audit log records who approved');
select tests.eq((select count(*) > 0 from public.audit_log where table_name = 'title_assignments'), true,
  'super_admin: title assignment in audit log');
select public.set_current_term((select id from public.terms where name = 'Sesi 2027/2028'));
select tests.eq((select count(*) from public.terms where is_current), 1::bigint, 'only one current term');
-- Titles from the old term no longer count: the Secretary is a plain member now.
select tests.logout();
select tests.eq(public.effective_permission_of('00000000-0000-4000-8000-000000000002'),
  'member'::public.permission_level, 'last term''s titles stop counting after switching term');

-- ---------------------------------------------------------------------------
-- Avatars bucket: write only inside your own folder.
-- ---------------------------------------------------------------------------
select tests.login('00000000-0000-4000-8000-000000000005');
select tests.rows($$insert into storage.objects (bucket_id, name, owner_id)
  values ('avatars', '00000000-0000-4000-8000-000000000005/me.webp', auth.uid()::text)$$, 1);
select tests.throws($$insert into storage.objects (bucket_id, name, owner_id)
  values ('avatars', '00000000-0000-4000-8000-000000000006/not-me.webp', auth.uid()::text)$$);
select tests.eq((select count(*) from storage.objects where bucket_id = 'avatars'
                 and name like '00000000-0000-4000-8000-000000000005/%'), 1::bigint, 'member reads avatars');
select tests.logout();
select tests.login('00000000-0000-4000-8000-000000000009');
select tests.eq((select count(*) from storage.objects where bucket_id = 'avatars'
                 and name like '00000000-0000-4000-8000-000000000005/%'), 0::bigint, 'suspended cannot read avatars');
select tests.logout();

select 'phase1_rls: all tests passed' as result;

rollback;
