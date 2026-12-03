-- Phase 2: class sessions, QR check-in, attendance, point rules and the points ledger.
-- See docs/DECISIONS.md D-021..D-026.

-- ---------------------------------------------------------------------------
-- Settings: real class times (10 pm to midnight). A class may end after
-- midnight, so the end time only has to differ from the start time.
-- ---------------------------------------------------------------------------
alter table public.settings drop constraint settings_check;
alter table public.settings add constraint settings_class_times_differ
  check (class_end_time <> class_start_time);

update public.settings
set class_start_time = '22:00', class_end_time = '00:00', default_venue = 'CeTAL Lobby, UTP';

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.session_kind as enum ('regular', 'extra');
create type public.session_status as enum ('scheduled', 'open', 'closed', 'cancelled');
create type public.attendance_status as enum ('present', 'late', 'excused', 'absent');
create type public.attendance_method as enum ('qr', 'manual');
create type public.point_source as enum ('class', 'program', 'performance', 'bonus');
create type public.ledger_source as enum ('class', 'program', 'performance', 'bonus', 'manual', 'reversal');

-- ---------------------------------------------------------------------------
-- Time helpers (all business logic runs in Malaysia time)
-- ---------------------------------------------------------------------------

-- A Malaysian date + time as an exact moment.
create function public.myt(p_date date, p_time time)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select (p_date + p_time) at time zone 'Asia/Kuala_Lumpur';
$$;

-- Today's date in Malaysia.
create function public.myt_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Asia/Kuala_Lumpur')::date;
$$;

-- The term a date belongs to (falls back to the current term).
create function public.term_for_date(p_date date)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select id from public.terms
     where p_date between start_date and end_date
     order by is_current desc limit 1),
    public.current_term_id()
  );
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  term_id uuid references public.terms (id) on delete set null,
  date date not null,
  start_time time not null,
  end_time time not null,
  -- Exact start/end moments, kept in sync by a trigger (end may be the next day).
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  venue text not null check (length(venue) between 1 and 120),
  kind public.session_kind not null default 'regular',
  status public.session_status not null default 'scheduled',
  cancel_reason text check (length(cancel_reason) <= 300),
  -- Random per-session key for signing QR codes. NEVER readable by the app
  -- (column privileges below); only the database functions use it.
  qr_secret text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  opened_at timestamptz,
  closed_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (start_time <> end_time),
  check (status <> 'cancelled' or cancel_reason is not null)
);
-- At most one regular session per day (makes the generator idempotent).
create unique index class_sessions_one_regular_per_day on public.class_sessions (date) where kind = 'regular';
create index class_sessions_starts_at_idx on public.class_sessions (starts_at);
create index class_sessions_term_idx on public.class_sessions (term_id);
create index class_sessions_status_idx on public.class_sessions (status);
create index class_sessions_created_by_idx on public.class_sessions (created_by);

create function public.set_session_times()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.starts_at := public.myt(new.date, new.start_time);
  new.ends_at := public.myt(
    new.date + case when new.end_time <= new.start_time then 1 else 0 end,
    new.end_time
  );
  return new;
end;
$$;

create trigger set_session_times before insert or update of date, start_time, end_time
  on public.class_sessions for each row execute function public.set_session_times();
create trigger set_updated_at before update on public.class_sessions
  for each row execute function public.set_updated_at();

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.class_sessions (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  status public.attendance_status not null,
  method public.attendance_method not null,
  checked_in_at timestamptz,
  marked_by uuid references public.profiles (id) on delete set null,
  excuse_reason text check (length(excuse_reason) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, profile_id),
  check (status <> 'excused' or excuse_reason is not null)
);
create index attendance_profile_idx on public.attendance (profile_id);
create index attendance_marked_by_idx on public.attendance (marked_by);
create trigger set_updated_at before update on public.attendance
  for each row execute function public.set_updated_at();

create table public.point_rules (
  id uuid primary key default gen_random_uuid(),
  source public.point_source not null,
  activity_key text not null unique check (activity_key ~ '^[a-z0-9_]+$'),
  label_ms text not null,
  label_en text not null,
  points int not null check (points between -1000 and 1000),
  min_adjust int not null default 0 check (min_adjust <= 0),
  max_adjust int not null default 0 check (max_adjust >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger set_updated_at before update on public.point_rules
  for each row execute function public.set_updated_at();

-- Append-only: rows are never changed or deleted. Mistakes are fixed by adding a
-- "reversal" row that cancels the original (reverses_id), plus a new row if needed.
create table public.points_ledger (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete restrict,
  points int not null,
  source_type public.ledger_source not null,
  -- What earned it: attendance id, program id, performance id ... (no FK: varies).
  source_id uuid,
  term_id uuid references public.terms (id) on delete restrict,
  reason text check (length(reason) <= 300),
  awarded_by uuid references public.profiles (id) on delete set null,
  approved_by uuid references public.profiles (id) on delete set null,
  -- Set only on reversal rows; unique, so an entry can be reversed once.
  reverses_id uuid unique references public.points_ledger (id) on delete restrict,
  created_at timestamptz not null default now(),
  check ((source_type = 'reversal') = (reverses_id is not null))
);
create index points_ledger_profile_idx on public.points_ledger (profile_id, created_at desc);
create index points_ledger_source_idx on public.points_ledger (source_type, source_id);
create index points_ledger_term_idx on public.points_ledger (term_id);
create index points_ledger_awarded_by_idx on public.points_ledger (awarded_by);
create index points_ledger_approved_by_idx on public.points_ledger (approved_by);

create function public.points_ledger_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'points_ledger is append-only: add a reversal instead of changing rows'
    using errcode = '42501';
end;
$$;
create trigger points_ledger_no_update before update or delete on public.points_ledger
  for each row execute function public.points_ledger_append_only();
create trigger points_ledger_no_truncate before truncate on public.points_ledger
  for each statement execute function public.points_ledger_append_only();

-- Simple per-member rate limiting (check-in attempts). Not exposed to the app.
create table public.rate_limit_events (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  at timestamptz not null default now()
);
create index rate_limit_events_lookup_idx on public.rate_limit_events (profile_id, action, at desc);

-- Audit (spec: points_ledger and point_rules).
create trigger audit_points_ledger after insert on public.points_ledger
  for each row execute function public.audit_row();
create trigger audit_point_rules after insert or update or delete on public.point_rules
  for each row execute function public.audit_row();

-- ---------------------------------------------------------------------------
-- Who can run class: trainer, exco_admin, super_admin (strict spec; plain exco
-- cannot; see D-022).
-- ---------------------------------------------------------------------------
create function public.can_run_sessions()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_permission() in ('trainer', 'exco_admin', 'super_admin'), false);
$$;

-- ---------------------------------------------------------------------------
-- Points: class attendance
-- ---------------------------------------------------------------------------

-- Makes the ledger match an attendance record. Posts a reversal of the old entry
-- and a new entry when the points change (never edits). Idempotent. Internal.
create function public.award_class_points(p_attendance_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_att public.attendance%rowtype;
  v_session public.class_sessions%rowtype;
  v_target int := 0;
  v_active public.points_ledger%rowtype;
begin
  select * into v_att from public.attendance where id = p_attendance_id;
  if not found then return; end if;
  select * into v_session from public.class_sessions where id = v_att.session_id;

  if v_session.status <> 'cancelled' and v_att.status <> 'absent' then
    select coalesce(
      (select points from public.point_rules
       where active and activity_key = 'class_' || v_att.status::text), 0)
    into v_target;
  end if;

  -- The entry currently in force for this attendance (not yet reversed).
  select l.* into v_active
  from public.points_ledger l
  where l.source_type = 'class' and l.source_id = p_attendance_id
    and not exists (select 1 from public.points_ledger r where r.reverses_id = l.id)
  order by l.created_at desc
  limit 1;

  if found and v_active.points = v_target then return; end if;
  if not found and v_target = 0 then return; end if;

  if v_active.id is not null then
    insert into public.points_ledger
      (profile_id, points, source_type, source_id, term_id, reason, awarded_by, reverses_id)
    values
      (v_active.profile_id, -v_active.points, 'reversal', p_attendance_id, v_active.term_id,
       'class_status_changed', auth.uid(), v_active.id);
  end if;

  if v_target <> 0 then
    insert into public.points_ledger
      (profile_id, points, source_type, source_id, term_id, reason, awarded_by)
    values
      (v_att.profile_id, v_target, 'class', p_attendance_id,
       coalesce(public.current_term_id(), v_session.term_id),
       'class_' || v_att.status::text, auth.uid());
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Sessions
-- ---------------------------------------------------------------------------

-- Creates regular sessions for the next p_days days on the class days in settings.
-- Safe to run repeatedly. Run daily by pg_cron.
create function public.generate_class_sessions(p_days int default 14)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings public.settings%rowtype;
  v_count int := 0;
  v_day date;
  v_new int;
begin
  select * into v_settings from public.settings limit 1;
  for v_day in
    select d::date from generate_series(public.myt_today(), public.myt_today() + p_days, interval '1 day') d
  loop
    if extract(isodow from v_day)::smallint = any (v_settings.class_days) then
      insert into public.class_sessions (term_id, date, start_time, end_time, venue, kind)
      values (public.term_for_date(v_day), v_day, v_settings.class_start_time,
              v_settings.class_end_time, v_settings.default_venue, 'regular')
      on conflict (date) where kind = 'regular' do nothing;
      get diagnostics v_new = row_count;
      v_count := v_count + v_new;
    end if;
  end loop;
  return v_count;
end;
$$;

-- Trainer adds a one-off extra class.
create function public.create_extra_session(p_date date, p_start time, p_end time, p_venue text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.can_run_sessions() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_date < public.myt_today() then
    raise exception 'past_date' using errcode = 'P0001';
  end if;
  insert into public.class_sessions (term_id, date, start_time, end_time, venue, kind, created_by)
  values (public.term_for_date(p_date), p_date, p_start, p_end, p_venue, 'extra', auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

-- Change the time or venue of a session that hasn't finished.
create function public.update_session(p_session_id uuid, p_start time, p_end time, p_venue text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_run_sessions() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.class_sessions
  set start_time = p_start, end_time = p_end, venue = p_venue
  where id = p_session_id and status in ('scheduled', 'open');
  if not found then
    raise exception 'session_not_editable' using errcode = 'P0001';
  end if;
end;
$$;

-- Trainer opens today's session so members can check in.
create function public.open_session(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.class_sessions%rowtype;
begin
  if not public.can_run_sessions() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_session from public.class_sessions where id = p_session_id for update;
  if not found then
    raise exception 'Session not found' using errcode = 'P0002';
  end if;
  if v_session.status = 'open' then return; end if;
  if v_session.status <> 'scheduled' then
    raise exception 'session_not_scheduled' using errcode = 'P0001';
  end if;
  -- Only on the day: from 3 hours before the start until the end.
  if now() < v_session.starts_at - interval '3 hours' or now() > v_session.ends_at then
    raise exception 'not_today' using errcode = 'P0001';
  end if;
  update public.class_sessions set status = 'open', opened_at = now() where id = p_session_id;
end;
$$;

-- Internal: close a session and mark everyone who didn't attend as absent (no points).
-- Only active members who had joined before the class (advisors with base level
-- "viewer" are left out).
create function public.close_session_internal(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.class_sessions%rowtype;
begin
  select * into v_session from public.class_sessions where id = p_session_id for update;
  if not found or v_session.status <> 'open' then return; end if;

  insert into public.attendance (session_id, profile_id, status, method, marked_by)
  select v_session.id, p.id, 'absent', 'manual', auth.uid()
  from public.profiles p
  where p.status = 'active'
    and p.permission_level <> 'viewer'
    and coalesce(p.joined_at, p.created_at) <= v_session.starts_at
  on conflict (session_id, profile_id) do nothing;

  update public.class_sessions set status = 'closed', closed_at = now() where id = p_session_id;
end;
$$;

create function public.close_session(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_run_sessions() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.class_sessions where id = p_session_id and status = 'open') then
    raise exception 'session_not_open' using errcode = 'P0001';
  end if;
  perform public.close_session_internal(p_session_id);
end;
$$;

-- pg_cron, every 5 minutes: close sessions whose end time has passed.
create function public.auto_close_sessions()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_count int := 0;
begin
  for v_id in select id from public.class_sessions where status = 'open' and ends_at < now() loop
    perform public.close_session_internal(v_id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Cancel with a reason. The session no longer counts for attendance %, and any
-- points already given for it are reversed.
create function public.cancel_session(p_session_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_att_id uuid;
begin
  if not public.can_run_sessions() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;
  update public.class_sessions
  set status = 'cancelled', cancel_reason = left(trim(p_reason), 300)
  where id = p_session_id and status <> 'cancelled';
  if not found then
    raise exception 'session_not_found_or_cancelled' using errcode = 'P0001';
  end if;
  for v_att_id in select id from public.attendance where session_id = p_session_id loop
    perform public.award_class_points(v_att_id);
  end loop;
end;
$$;

-- Trainer marks one member by hand (present / late / excused + reason / absent).
-- Works on open and closed sessions, so mistakes can be fixed after class.
create function public.mark_attendance(
  p_session_id uuid,
  p_profile_id uuid,
  p_status public.attendance_status,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.can_run_sessions() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.class_sessions
                 where id = p_session_id and status in ('open', 'closed')) then
    raise exception 'session_not_open' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.profiles where id = p_profile_id and status = 'active') then
    raise exception 'Member not found' using errcode = 'P0002';
  end if;
  if p_status = 'excused' and coalesce(trim(p_reason), '') = '' then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;

  insert into public.attendance
    (session_id, profile_id, status, method, checked_in_at, marked_by, excuse_reason)
  values
    (p_session_id, p_profile_id, p_status, 'manual',
     case when p_status in ('present', 'late') then now() end,
     auth.uid(),
     case when p_status = 'excused' then left(trim(p_reason), 300) end)
  on conflict (session_id, profile_id) do update
    set status = excluded.status,
        method = 'manual',
        marked_by = excluded.marked_by,
        excuse_reason = excluded.excuse_reason,
        checked_in_at = coalesce(public.attendance.checked_in_at, excluded.checked_in_at)
  returning id into v_id;

  perform public.award_class_points(v_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Rotating QR code
--
-- Payload: "<session id>.<window>.<signature>", window = floor(unix seconds / 30),
-- signature = first 20 hex chars of HMAC-SHA256(session id + "." + window, qr_secret).
-- The current and previous window are accepted (at most 60 s old). Signing and
-- checking both happen here, so the secret never leaves the database (D-021).
-- ---------------------------------------------------------------------------
create function public.qr_window()
returns bigint
language sql
stable
set search_path = ''
as $$
  select floor(extract(epoch from now()) / 30)::bigint;
$$;

create function public.qr_signature(p_session_id uuid, p_window bigint, p_secret text)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(encode(extensions.hmac(p_session_id::text || '.' || p_window::text, p_secret, 'sha256'), 'hex'), 20);
$$;

-- For the trainer's QR screen: the current code, when it expires, and how many
-- have checked in so far.
create function public.session_qr(p_session_id uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.class_sessions%rowtype;
  v_window bigint := public.qr_window();
begin
  if not public.can_run_sessions() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_session from public.class_sessions where id = p_session_id;
  if not found or v_session.status <> 'open' then
    raise exception 'session_not_open' using errcode = 'P0001';
  end if;
  return json_build_object(
    'token', v_session.id::text || '.' || v_window || '.' || public.qr_signature(v_session.id, v_window, v_session.qr_secret),
    'expires_in_ms', greatest(0, round(((v_window + 1) * 30 - extract(epoch from now())) * 1000)),
    'checked_in', (select count(*) from public.attendance
                   where session_id = v_session.id and status in ('present', 'late'))
  );
end;
$$;

-- Member scans the QR code. Returns {ok, status, already} or {ok: false, error}.
-- Errors are returned (not raised) so the rate-limit record is kept.
create function public.check_in(p_payload text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_settings public.settings%rowtype;
  v_parts text[];
  v_session_id uuid;
  v_window bigint;
  v_now_window bigint := public.qr_window();
  v_session public.class_sessions%rowtype;
  v_existing public.attendance%rowtype;
  v_status public.attendance_status;
  v_id uuid;
begin
  if not public.has_permission('viewer') then
    return json_build_object('ok', false, 'error', 'not_active');
  end if;

  -- Rate limit: at most 10 attempts per minute per member.
  delete from public.rate_limit_events where profile_id = v_uid and action = 'check_in' and at < now() - interval '1 day';
  insert into public.rate_limit_events (profile_id, action) values (v_uid, 'check_in');
  if (select count(*) from public.rate_limit_events
      where profile_id = v_uid and action = 'check_in' and at > now() - interval '1 minute') > 10 then
    return json_build_object('ok', false, 'error', 'rate_limited');
  end if;

  v_parts := string_to_array(coalesce(p_payload, ''), '.');
  if coalesce(array_length(v_parts, 1), 0) <> 3
     or v_parts[1] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or v_parts[2] !~ '^[0-9]{1,12}$'
     or v_parts[3] !~ '^[0-9a-f]{20}$' then
    return json_build_object('ok', false, 'error', 'qr_invalid');
  end if;
  v_session_id := v_parts[1]::uuid;
  v_window := v_parts[2]::bigint;

  select * into v_session from public.class_sessions where id = v_session_id;
  if not found or public.qr_signature(v_session_id, v_window, v_session.qr_secret) <> v_parts[3] then
    return json_build_object('ok', false, 'error', 'qr_invalid');
  end if;
  if v_window not in (v_now_window, v_now_window - 1) then
    return json_build_object('ok', false, 'error', 'qr_expired');
  end if;
  if v_session.status <> 'open' then
    return json_build_object('ok', false, 'error', 'session_not_open');
  end if;

  select * into v_existing from public.attendance where session_id = v_session_id and profile_id = v_uid;
  if found then
    return json_build_object('ok', true, 'already', true, 'status', v_existing.status);
  end if;

  select * into v_settings from public.settings limit 1;
  if now() < v_session.starts_at - make_interval(mins => v_settings.checkin_open_minutes_before)
     or now() > v_session.starts_at + make_interval(mins => v_settings.checkin_close_minutes_after) then
    return json_build_object('ok', false, 'error', 'outside_window');
  end if;

  v_status := case
    when now() > v_session.starts_at + make_interval(mins => v_settings.late_after_minutes) then 'late'
    else 'present'
  end;

  insert into public.attendance (session_id, profile_id, status, method, checked_in_at, marked_by)
  values (v_session_id, v_uid, v_status, 'qr', now(), v_uid)
  on conflict (session_id, profile_id) do nothing
  returning id into v_id;

  if v_id is null then
    -- Scanned twice at the same moment: the other request won.
    return json_build_object('ok', true, 'already', true, 'status', v_status);
  end if;

  perform public.award_class_points(v_id);
  return json_build_object('ok', true, 'already', false, 'status', v_status);
end;
$$;

-- ---------------------------------------------------------------------------
-- Points: manual adjustments and reversals
-- ---------------------------------------------------------------------------

-- exco_admin gives or removes points by hand, with a reason. Never for themselves.
create function public.manual_adjust(p_profile_id uuid, p_points int, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.has_permission('exco_admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_profile_id = auth.uid() then
    raise exception 'You cannot adjust your own points' using errcode = '42501';
  end if;
  if p_points = 0 or p_points not between -100 and 100 then
    raise exception 'points_out_of_range' using errcode = 'P0001';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.profiles where id = p_profile_id and status in ('active', 'alumni')) then
    raise exception 'Member not found' using errcode = 'P0002';
  end if;
  insert into public.points_ledger
    (profile_id, points, source_type, term_id, reason, awarded_by, approved_by)
  values
    (p_profile_id, p_points, 'manual', public.current_term_id(), left(trim(p_reason), 300), auth.uid(), auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

-- super_admin cancels a ledger entry by adding its opposite.
create function public.reverse_entry(p_ledger_id uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry public.points_ledger%rowtype;
  v_id uuid;
begin
  if not public.has_permission('super_admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;
  select * into v_entry from public.points_ledger where id = p_ledger_id;
  if not found then
    raise exception 'Entry not found' using errcode = 'P0002';
  end if;
  if v_entry.source_type = 'reversal'
     or exists (select 1 from public.points_ledger where reverses_id = p_ledger_id) then
    raise exception 'already_reversed' using errcode = 'P0001';
  end if;
  insert into public.points_ledger
    (profile_id, points, source_type, source_id, term_id, reason, awarded_by, approved_by, reverses_id)
  values
    (v_entry.profile_id, -v_entry.points, 'reversal', v_entry.source_id, v_entry.term_id,
     left(trim(p_reason), 300), auth.uid(), auth.uid(), v_entry.id)
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Summary views (security_invoker: each reader only sees rows RLS allows them)
-- ---------------------------------------------------------------------------

-- Per member and term. Only closed sessions count ("held"); cancelled and
-- never-opened sessions don't. Excused sessions are left out of the percentage.
-- current_streak = present/late sessions since the last absence.
create view public.attendance_summary with (security_invoker = true) as
with held as (
  select a.profile_id, s.term_id, s.starts_at, a.status
  from public.attendance a
  join public.class_sessions s on s.id = a.session_id
  where s.status = 'closed'
),
last_absent as (
  select profile_id, term_id, max(starts_at) as at
  from held where status = 'absent'
  group by profile_id, term_id
)
select
  h.profile_id,
  h.term_id,
  count(*)::int as sessions_held,
  (count(*) filter (where h.status = 'present'))::int as present,
  (count(*) filter (where h.status = 'late'))::int as late,
  (count(*) filter (where h.status = 'excused'))::int as excused,
  (count(*) filter (where h.status = 'absent'))::int as absent,
  round(
    100.0 * count(*) filter (where h.status in ('present', 'late'))
    / nullif(count(*) - count(*) filter (where h.status = 'excused'), 0),
    1
  ) as attendance_pct,
  (count(*) filter (where h.status in ('present', 'late')
                    and h.starts_at > coalesce(la.at, '-infinity'::timestamptz)))::int as current_streak
from held h
left join last_absent la on la.profile_id = h.profile_id and la.term_id is not distinct from h.term_id
group by h.profile_id, h.term_id, la.at;

-- Per member: current-term and lifetime totals, lifetime split by source.
-- Reversals count under the source of the entry they cancel.
create view public.member_points_summary with (security_invoker = true) as
select
  l.profile_id,
  coalesce(sum(l.points) filter (where l.term_id = public.current_term_id()), 0)::int as term_total,
  coalesce(sum(l.points), 0)::int as lifetime_total,
  coalesce(sum(l.points) filter (where coalesce(o.source_type, l.source_type) = 'class'), 0)::int as class_total,
  coalesce(sum(l.points) filter (where coalesce(o.source_type, l.source_type) = 'program'), 0)::int as program_total,
  coalesce(sum(l.points) filter (where coalesce(o.source_type, l.source_type) = 'performance'), 0)::int as performance_total,
  coalesce(sum(l.points) filter (where coalesce(o.source_type, l.source_type) not in ('class', 'program', 'performance')), 0)::int as other_total
from public.points_ledger l
left join public.points_ledger o on o.id = l.reverses_id
group by l.profile_id;

-- ---------------------------------------------------------------------------
-- Row-Level Security and privileges (D-016: explicit grants)
-- ---------------------------------------------------------------------------
alter table public.class_sessions enable row level security;
alter table public.attendance enable row level security;
alter table public.point_rules enable row level security;
alter table public.points_ledger enable row level security;
alter table public.rate_limit_events enable row level security;

-- class_sessions: everyone active sees the schedule; changes only via functions.
-- qr_secret is left out of the column grant, so the app can never read it.
-- (That also means the app must list columns; select('*') is refused.)
create policy "class_sessions: active members read" on public.class_sessions
  for select to authenticated using ((select public.has_permission('viewer')));
grant select (id, term_id, date, start_time, end_time, starts_at, ends_at, venue, kind, status,
              cancel_reason, opened_at, closed_at, created_by, created_at, updated_at)
  on public.class_sessions to authenticated;

-- attendance: your own records; session runners and exco_admin see everyone's.
create policy "attendance: own, session runners and exco_admin read" on public.attendance
  for select to authenticated
  using (profile_id = (select auth.uid())
         or (select public.can_run_sessions())
         or (select public.has_permission('exco_admin')));
grant select on public.attendance to authenticated;

-- point_rules: everyone active reads; super_admin edits.
create policy "point_rules: active members read" on public.point_rules
  for select to authenticated using ((select public.has_permission('viewer')));
create policy "point_rules: super_admin update" on public.point_rules
  for update to authenticated
  using ((select public.has_permission('super_admin')))
  with check ((select public.has_permission('super_admin')));
grant select on public.point_rules to authenticated;
grant update (label_ms, label_en, points, min_adjust, max_adjust, active) on public.point_rules to authenticated;

-- points_ledger: your own entries; exco_admin sees all. Writes only via functions.
create policy "points_ledger: own and exco_admin read" on public.points_ledger
  for select to authenticated
  using (profile_id = (select auth.uid()) or (select public.has_permission('exco_admin')));
grant select on public.points_ledger to authenticated;

grant select on public.attendance_summary, public.member_points_summary to authenticated;

-- rate_limit_events: no access from the app at all.
grant all on public.class_sessions, public.attendance, public.point_rules, public.points_ledger,
  public.rate_limit_events, public.attendance_summary, public.member_points_summary to service_role;
revoke all on public.class_sessions, public.attendance, public.point_rules, public.points_ledger,
  public.rate_limit_events, public.attendance_summary, public.member_points_summary from anon;

-- Function privileges: callable by signed-in users (each checks permission) ...
revoke execute on all functions in schema public from anon;
grant execute on function public.can_run_sessions() to authenticated;
grant execute on function public.check_in(text) to authenticated;
grant execute on function public.session_qr(uuid) to authenticated;
grant execute on function public.open_session(uuid) to authenticated;
grant execute on function public.close_session(uuid) to authenticated;
grant execute on function public.cancel_session(uuid, text) to authenticated;
grant execute on function public.mark_attendance(uuid, uuid, public.attendance_status, text) to authenticated;
grant execute on function public.create_extra_session(date, time, time, text) to authenticated;
grant execute on function public.update_session(uuid, time, time, text) to authenticated;
grant execute on function public.manual_adjust(uuid, int, text) to authenticated;
grant execute on function public.reverse_entry(uuid, text) to authenticated;
-- ... and internal ones that only the database itself (or pg_cron) may run.
revoke execute on function public.award_class_points(uuid) from public, authenticated;
revoke execute on function public.generate_class_sessions(int) from public, authenticated;
revoke execute on function public.close_session_internal(uuid) from public, authenticated;
revoke execute on function public.auto_close_sessions() from public, authenticated;
revoke execute on function public.term_for_date(date) from public, authenticated;
revoke execute on function public.qr_signature(uuid, bigint, text) from public, authenticated;
revoke execute on function public.points_ledger_append_only() from public, authenticated;
revoke execute on function public.set_session_times() from public, authenticated;

-- ---------------------------------------------------------------------------
-- Point rules (CLAUDE.md § 7). super_admin can edit these later.
-- ---------------------------------------------------------------------------
insert into public.point_rules (source, activity_key, label_ms, label_en, points, min_adjust, max_adjust) values
  ('class', 'class_present', 'Hadir kelas', 'Class: present', 2, 0, 0),
  ('class', 'class_late', 'Hadir lewat', 'Class: late', 1, 0, 0),
  ('class', 'class_excused', 'Dikecualikan', 'Class: excused', 0, 0, 0),
  ('bonus', 'class_perfect_month', 'Kehadiran penuh sebulan', 'Perfect month', 5, 0, 0),
  ('program', 'prog_director', 'Pengarah program', 'Project Director', 20, -2, 3),
  ('program', 'prog_core', 'Timbalan / Setiausaha / Bendahari program', 'Deputy / Secretary / Treasurer', 15, -2, 3),
  ('program', 'prog_unit_head', 'Ketua unit', 'Unit head', 10, -2, 3),
  ('program', 'prog_committee', 'AJK', 'Committee', 6, -2, 3),
  ('program', 'prog_volunteer', 'Sukarelawan', 'Volunteer', 3, -2, 3),
  ('performance', 'perf_lead', 'Persembahan: utama', 'Performance: lead', 15, 0, 0),
  ('performance', 'perf_performer', 'Persembahan: pemain', 'Performance: performer', 10, 0, 0),
  ('performance', 'perf_reserve_crew', 'Persembahan: simpanan / krew', 'Performance: reserve / crew', 5, 0, 0),
  ('bonus', 'perf_place_1', 'Johan', '1st place', 15, 0, 0),
  ('bonus', 'perf_place_2', 'Naib johan', '2nd place', 10, 0, 0),
  ('bonus', 'perf_place_3', 'Tempat ketiga', '3rd place', 5, 0, 0);

-- ---------------------------------------------------------------------------
-- Scheduled jobs (pg_cron runs in UTC; Malaysia is UTC+8)
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron;

-- 00:05 MYT daily = 16:05 UTC.
select cron.schedule('generate-class-sessions', '5 16 * * *', $$select public.generate_class_sessions(14)$$);
-- Every 5 minutes.
select cron.schedule('auto-close-sessions', '*/5 * * * *', $$select public.auto_close_sessions()$$);

-- Create the first two weeks of sessions now.
select public.generate_class_sessions(14);
