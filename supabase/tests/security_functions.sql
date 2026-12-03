-- Guard: which database functions can the app's roles call?
--
-- Signed-out visitors (anon) may only call verify_points_statement (public /verify page). Signed-in users
-- (authenticated) may call exactly the list below, and every one of them checks
-- permission itself. If you add a function the app should call, GRANT it in your
-- migration AND add it here. If this test fails unexpectedly, a migration has
-- exposed an internal function (see docs/DECISIONS.md D-027).
-- Run: npm run test:db

begin;

do $$
declare
  v_expected text[] := array[
    'approve_member', 'can_edit_post', 'can_run_sessions', 'cancel_session', 'check_in',
    'close_session', 'create_extra_session', 'current_permission', 'current_term_id',
    'directory_members', 'has_permission', 'manual_adjust', 'mark_attendance', 'member_cards',
    'open_session', 'reject_member', 'reverse_entry', 'save_push_subscription', 'session_qr',
    'set_base_permission', 'set_comment_hidden', 'set_current_term', 'set_member_status',
    'set_silat_level', 'update_session',
    -- Phase 4
    'approve_performance', 'approve_program', 'can_post_to', 'can_see_program', 'is_program_director',
    'issue_points_statement', 'leaderboard', 'program_role_points', 'return_performance', 'return_program',
    'reverse_performance', 'reverse_program', 'review_set_effort', 'submit_performance', 'submit_program',
    'verify_points_statement'
  ];
  -- The only function signed-out visitors may call: the public statement check.
  v_expected_anon text[] := array['verify_points_statement'];
  v_actual text[];
  v_anon text[];
begin
  select coalesce(array_agg(distinct p.proname order by p.proname), '{}') into v_actual
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'EXECUTE');

  select coalesce(array_agg(distinct p.proname order by p.proname), '{}') into v_anon
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE');

  if v_anon <> v_expected_anon then
    raise exception 'FAIL signed-out visitors can call: % (expected only %)', v_anon, v_expected_anon;
  end if;
  if exists (select unnest(v_actual) except select unnest(v_expected)) then
    raise exception 'FAIL signed-in users can call unexpected functions: %',
      (select array_agg(x) from (select unnest(v_actual) except select unnest(v_expected)) t(x));
  end if;
  if exists (select unnest(v_expected) except select unnest(v_actual)) then
    raise exception 'FAIL expected functions missing a grant: %',
      (select array_agg(x) from (select unnest(v_expected) except select unnest(v_actual)) t(x));
  end if;
end $$;

select 'security_functions: all tests passed' as result;

rollback;
