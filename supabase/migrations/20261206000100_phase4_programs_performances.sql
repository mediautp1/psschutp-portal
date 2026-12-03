-- Phase 4: programs (Project Directors), performances, approvals that post
-- points, leaderboard, points statements, program-audience posts and member
-- notifications. See docs/DECISIONS.md D-036..D-043.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.review_status as enum ('planning', 'active', 'submitted', 'approved', 'rejected');
create type public.effort_level as enum ('below', 'met', 'exceeded');
create type public.performance_type as enum ('rasmi', 'pertandingan', 'demonstrasi', 'kebudayaan');
create type public.performance_part as enum ('lead', 'performer', 'reserve', 'crew');

-- ---------------------------------------------------------------------------
-- Programs
-- ---------------------------------------------------------------------------
create table public.programs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  description text check (length(description) <= 2000),
  start_date date not null,
  end_date date not null,
  director_id uuid not null references public.profiles (id) on delete restrict,
  status public.review_status not null default 'active',
  submitted_by uuid references public.profiles (id) on delete set null,
  submitted_at timestamptz,
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  review_note text check (length(review_note) <= 1000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index programs_director_idx on public.programs (director_id);
create index programs_status_idx on public.programs (status);
create index programs_submitted_by_idx on public.programs (submitted_by);
create index programs_approved_by_idx on public.programs (approved_by);
create index programs_created_by_idx on public.programs (created_by);

create table public.program_roles (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete restrict,
  role_key text not null references public.point_rules (activity_key) on update cascade,
  effort public.effort_level not null default 'met',
  note text check (length(note) <= 300),
  -- Filled in when the program is approved (rule points + effort adjustment).
  computed_points int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (program_id, profile_id)
);
create index program_roles_profile_idx on public.program_roles (profile_id);
create index program_roles_role_idx on public.program_roles (role_key);

-- ---------------------------------------------------------------------------
-- Performances
-- ---------------------------------------------------------------------------
create table public.performances (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  date date not null,
  venue text check (length(venue) <= 120),
  organiser text check (length(organiser) <= 120),
  type public.performance_type not null default 'demonstrasi',
  -- "placing" is a reserved word in SQL, so it is always written in quotes.
  "placing" smallint check ("placing" between 1 and 3),
  status public.review_status not null default 'active',
  submitted_by uuid references public.profiles (id) on delete set null,
  submitted_at timestamptz,
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  review_note text check (length(review_note) <= 1000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index performances_status_idx on public.performances (status, date desc);
create index performances_submitted_by_idx on public.performances (submitted_by);
create index performances_approved_by_idx on public.performances (approved_by);
create index performances_created_by_idx on public.performances (created_by);

create table public.performance_participants (
  id uuid primary key default gen_random_uuid(),
  performance_id uuid not null references public.performances (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete restrict,
  part public.performance_part not null,
  computed_points int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (performance_id, profile_id)
);
create index performance_participants_profile_idx on public.performance_participants (profile_id);

create table public.performance_media (
  id uuid primary key default gen_random_uuid(),
  performance_id uuid not null references public.performances (id) on delete cascade,
  storage_path text not null unique,
  width int not null check (width between 1 and 10000),
  height int not null check (height between 1 and 10000),
  display_order int not null default 0,
  created_at timestamptz not null default now()
);
create index performance_media_perf_idx on public.performance_media (performance_id, display_order);

-- ---------------------------------------------------------------------------
-- Points statements (snapshot of what was printed, for /verify/<id>)
-- ---------------------------------------------------------------------------
create table public.points_statements (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  member_name text not null,
  term_id uuid references public.terms (id) on delete set null,
  term_name text,
  term_total int not null,
  lifetime_total int not null,
  entry_count int not null,
  signed_by text,
  generated_at timestamptz not null default now()
);
create index points_statements_profile_idx on public.points_statements (profile_id, generated_at desc);
create index points_statements_term_idx on public.points_statements (term_id);

-- ---------------------------------------------------------------------------
-- Direct notifications to members (e.g. "your program was approved"), sent by
-- the same push dispatcher as announcements. Server only.
-- ---------------------------------------------------------------------------
create table public.member_notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text not null,
  url text not null default '/',
  attempts int not null default 0,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index member_notifications_pending_idx on public.member_notifications (created_at) where sent_at is null;
create index member_notifications_profile_idx on public.member_notifications (profile_id);

create trigger set_updated_at before update on public.programs
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.program_roles
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.performances
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.performance_participants
  for each row execute function public.set_updated_at();

create trigger audit_programs after insert or update or delete on public.programs
  for each row execute function public.audit_row();
create trigger audit_performances after insert or update or delete on public.performances
  for each row execute function public.audit_row();

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Is the signed-in (active) member the Project Director of this program?
create function public.is_program_director(p_program_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_permission('member')
     and exists (select 1 from public.programs where id = p_program_id and director_id = auth.uid());
$$;

-- Can the signed-in member see posts for this program's audience?
-- Exco and above, the director, and everyone listed in the program.
create function public.can_see_program(p_program_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_permission('exco')
     or (public.has_permission('viewer') and (
          exists (select 1 from public.programs where id = p_program_id and director_id = auth.uid())
          or exists (select 1 from public.program_roles where program_id = p_program_id and profile_id = auth.uid())));
$$;

-- Points for one program role: rule points + effort (below = min_adjust,
-- met = 0, exceeded = max_adjust). Mirrored in lib/points.ts for the live preview.
create function public.program_role_points(p_role_key text, p_effort public.effort_level)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select r.points + case p_effort when 'below' then r.min_adjust when 'exceeded' then r.max_adjust else 0 end
  from public.point_rules r
  where r.activity_key = p_role_key;
$$;

-- Points for one performer: part points, plus the placing bonus for lead and
-- performers (not reserve or crew). Returns {part, bonus}.
create function public.performance_points(p_part public.performance_part, p_placing smallint)
returns table (part_points int, bonus_points int, part_key text, bonus_key text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce((select points from public.point_rules where activity_key = k.part_key), 0),
    case when p_placing is not null and p_part in ('lead', 'performer')
         then coalesce((select points from public.point_rules where activity_key = 'perf_place_' || p_placing), 0)
         else 0 end,
    k.part_key,
    case when p_placing is not null and p_part in ('lead', 'performer') then 'perf_place_' || p_placing end
  from (select case p_part when 'lead' then 'perf_lead' when 'performer' then 'perf_performer'
               else 'perf_reserve_crew' end as part_key) k;
$$;

-- Internal switch that lets approval functions change locked rows.
create function public.set_review_bypass(p_on boolean)
returns void
language sql
set search_path = ''
as $$
  select set_config('app.review_bypass', case when p_on then 'on' else 'off' end, true);
$$;

-- ---------------------------------------------------------------------------
-- Guards
-- ---------------------------------------------------------------------------

-- The director always has a "prog_director" row (kept in sync here), which only
-- the approver can change (D-037).
create function public.programs_sync_director()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.director_id is distinct from old.director_id then
    perform public.set_review_bypass(true);
    delete from public.program_roles
    where program_id = new.id and role_key = 'prog_director' and profile_id <> new.director_id;
    insert into public.program_roles (program_id, profile_id, role_key, effort)
    values (new.id, new.director_id, 'prog_director', 'met')
    on conflict (program_id, profile_id) do update set role_key = 'prog_director', effort = 'met';
    perform public.set_review_bypass(false);
  end if;
  return null;
end;
$$;
create trigger programs_sync_director after insert or update of director_id on public.programs
  for each row execute function public.programs_sync_director();

-- Program roles can only change while the program is being prepared, never the
-- director's own row, only program roles, only active members.
create function public.program_roles_guard()
returns trigger
language plpgsql
security definer -- reads other members' status, which the caller may not see
set search_path = ''
as $$
declare
  v_program public.programs%rowtype;
begin
  if current_setting('app.review_bypass', true) = 'on' then
    return coalesce(new, old);
  end if;
  select * into v_program from public.programs where id = coalesce(new.program_id, old.program_id);
  if v_program.status not in ('planning', 'active') then
    raise exception 'program_locked' using errcode = 'P0001';
  end if;
  if tg_op <> 'INSERT' and old.profile_id = v_program.director_id then
    raise exception 'director_row_locked' using errcode = 'P0001';
  end if;
  if tg_op <> 'DELETE' then
    if new.profile_id = v_program.director_id or new.role_key = 'prog_director' then
      raise exception 'director_row_locked' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.point_rules where activity_key = new.role_key and source = 'program' and active) then
      raise exception 'invalid_role' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.profiles where id = new.profile_id and status = 'active') then
      raise exception 'member_not_active' using errcode = 'P0001';
    end if;
    new.computed_points := null;
  end if;
  return coalesce(new, old);
end;
$$;
create trigger program_roles_guard before insert or update or delete on public.program_roles
  for each row execute function public.program_roles_guard();

create function public.performance_participants_guard()
returns trigger
language plpgsql
security definer -- reads other members' status, which the caller may not see
set search_path = ''
as $$
begin
  if current_setting('app.review_bypass', true) = 'on' then
    return coalesce(new, old);
  end if;
  if (select status from public.performances where id = coalesce(new.performance_id, old.performance_id))
     not in ('planning', 'active') then
    raise exception 'performance_locked' using errcode = 'P0001';
  end if;
  if tg_op <> 'DELETE' then
    if not exists (select 1 from public.profiles where id = new.profile_id and status = 'active') then
      raise exception 'member_not_active' using errcode = 'P0001';
    end if;
    new.computed_points := null;
  end if;
  return coalesce(new, old);
end;
$$;
create trigger performance_participants_guard before insert or update or delete on public.performance_participants
  for each row execute function public.performance_participants_guard();

-- Details of a submitted/approved performance can't change (except photos).
create function public.performances_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('app.review_bypass', true) = 'on' then return new; end if;
  if old.status not in ('planning', 'active') then
    raise exception 'performance_locked' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger performances_guard before update on public.performances
  for each row execute function public.performances_guard();

create function public.programs_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('app.review_bypass', true) = 'on' then return new; end if;
  if old.status not in ('planning', 'active') then
    raise exception 'program_locked' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger programs_guard before update on public.programs
  for each row execute function public.programs_guard();

-- ---------------------------------------------------------------------------
-- Program workflow: submit → (return | reject | approve) → reverse (super_admin)
-- ---------------------------------------------------------------------------
create function public.submit_program(p_program_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (public.is_program_director(p_program_id) or public.has_permission('exco')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform public.set_review_bypass(true);
  update public.programs
  set status = 'submitted', submitted_by = auth.uid(), submitted_at = now()
  where id = p_program_id and status in ('planning', 'active');
  if not found then
    raise exception 'not_editable' using errcode = 'P0001';
  end if;
  perform public.set_review_bypass(false);
end;
$$;

-- Approver sends it back to the director to fix (with a note) or rejects it.
create function public.return_program(p_program_id uuid, p_note text, p_reject boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('exco_admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if coalesce(trim(p_note), '') = '' then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;
  perform public.set_review_bypass(true);
  update public.programs
  set status = case when p_reject then 'rejected'::public.review_status else 'active'::public.review_status end,
      review_note = left(trim(p_note), 1000)
  where id = p_program_id and status = 'submitted';
  if not found then
    raise exception 'not_submitted' using errcode = 'P0001';
  end if;
  perform public.set_review_bypass(false);
end;
$$;

-- During review the approver may change anyone's effort (including the director's).
create function public.review_set_effort(p_role_id uuid, p_effort public.effort_level)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_program public.programs%rowtype;
begin
  select pr.* into v_program from public.programs pr
  join public.program_roles r on r.program_id = pr.id where r.id = p_role_id;
  if not found then
    raise exception 'Not found' using errcode = 'P0002';
  end if;
  if not public.has_permission('exco_admin')
     or auth.uid() in (v_program.director_id, v_program.submitted_by) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_program.status <> 'submitted' then
    raise exception 'not_submitted' using errcode = 'P0001';
  end if;
  perform public.set_review_bypass(true);
  update public.program_roles set effort = p_effort where id = p_role_id;
  perform public.set_review_bypass(false);
end;
$$;

create function public.approve_program(p_program_id uuid, p_note text default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_program public.programs%rowtype;
  v_role record;
  v_points int;
  v_total int := 0;
begin
  if not public.has_permission('exco_admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_program from public.programs where id = p_program_id for update;
  if not found then
    raise exception 'Not found' using errcode = 'P0002';
  end if;
  -- Nobody approves their own program (CLAUDE.md § 7).
  if auth.uid() in (v_program.director_id, v_program.submitted_by) then
    raise exception 'cannot_approve_own' using errcode = '42501';
  end if;
  if v_program.status <> 'submitted' then
    raise exception 'not_submitted' using errcode = 'P0001';
  end if;

  perform public.set_review_bypass(true);
  for v_role in select * from public.program_roles where program_id = p_program_id loop
    v_points := coalesce(public.program_role_points(v_role.role_key, v_role.effort), 0);
    update public.program_roles set computed_points = v_points where id = v_role.id;
    if v_points <> 0 then
      insert into public.points_ledger
        (profile_id, points, source_type, source_id, term_id, reason, awarded_by, approved_by)
      values
        (v_role.profile_id, v_points, 'program', p_program_id, public.current_term_id(),
         v_role.role_key, v_program.submitted_by, auth.uid());
    end if;
    insert into public.member_notifications (profile_id, title, body, url)
    values (v_role.profile_id, 'Program diluluskan',
            v_program.name || ': +' || v_points || ' mata', '/points');
    v_total := v_total + v_points;
  end loop;
  update public.programs
  set status = 'approved', approved_by = auth.uid(), approved_at = now(),
      review_note = nullif(left(trim(coalesce(p_note, '')), 1000), '')
  where id = p_program_id;
  perform public.set_review_bypass(false);
  return v_total;
end;
$$;

-- super_admin takes back all of an approved program's points (correction
-- entries) and hands it back to the director to fix (D-040).
create function public.reverse_program(p_program_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry public.points_ledger%rowtype;
begin
  if not public.has_permission('super_admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.programs where id = p_program_id and status = 'approved') then
    raise exception 'not_approved' using errcode = 'P0001';
  end if;
  for v_entry in
    select l.* from public.points_ledger l
    where l.source_type = 'program' and l.source_id = p_program_id
      and not exists (select 1 from public.points_ledger r where r.reverses_id = l.id)
  loop
    insert into public.points_ledger
      (profile_id, points, source_type, source_id, term_id, reason, awarded_by, approved_by, reverses_id)
    values
      (v_entry.profile_id, -v_entry.points, 'reversal', p_program_id, v_entry.term_id,
       left(trim(p_reason), 300), auth.uid(), auth.uid(), v_entry.id);
  end loop;
  perform public.set_review_bypass(true);
  update public.program_roles set computed_points = null where program_id = p_program_id;
  update public.programs
  set status = 'active', approved_by = null, approved_at = null, review_note = left(trim(p_reason), 1000)
  where id = p_program_id;
  perform public.set_review_bypass(false);
end;
$$;

-- ---------------------------------------------------------------------------
-- Performance workflow (same shape; trainers and above record them)
-- ---------------------------------------------------------------------------
create function public.submit_performance(p_performance_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('trainer') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.performance_participants where performance_id = p_performance_id) then
    raise exception 'no_participants' using errcode = 'P0001';
  end if;
  perform public.set_review_bypass(true);
  update public.performances
  set status = 'submitted', submitted_by = auth.uid(), submitted_at = now()
  where id = p_performance_id and status in ('planning', 'active');
  if not found then
    raise exception 'not_editable' using errcode = 'P0001';
  end if;
  perform public.set_review_bypass(false);
end;
$$;

create function public.return_performance(p_performance_id uuid, p_note text, p_reject boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('exco_admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if coalesce(trim(p_note), '') = '' then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;
  perform public.set_review_bypass(true);
  update public.performances
  set status = case when p_reject then 'rejected'::public.review_status else 'active'::public.review_status end,
      review_note = left(trim(p_note), 1000)
  where id = p_performance_id and status = 'submitted';
  if not found then
    raise exception 'not_submitted' using errcode = 'P0001';
  end if;
  perform public.set_review_bypass(false);
end;
$$;

create function public.approve_performance(p_performance_id uuid, p_note text default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perf public.performances%rowtype;
  v_p record;
  v_pts record;
  v_total int := 0;
begin
  if not public.has_permission('exco_admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_perf from public.performances where id = p_performance_id for update;
  if not found then
    raise exception 'Not found' using errcode = 'P0002';
  end if;
  if auth.uid() = v_perf.submitted_by then
    raise exception 'cannot_approve_own' using errcode = '42501';
  end if;
  if v_perf.status <> 'submitted' then
    raise exception 'not_submitted' using errcode = 'P0001';
  end if;

  perform public.set_review_bypass(true);
  for v_p in select * from public.performance_participants where performance_id = p_performance_id loop
    select * into v_pts from public.performance_points(v_p.part, v_perf."placing");
    update public.performance_participants
    set computed_points = v_pts.part_points + v_pts.bonus_points where id = v_p.id;
    if v_pts.part_points <> 0 then
      insert into public.points_ledger
        (profile_id, points, source_type, source_id, term_id, reason, awarded_by, approved_by)
      values (v_p.profile_id, v_pts.part_points, 'performance', p_performance_id, public.current_term_id(),
              v_pts.part_key, v_perf.submitted_by, auth.uid());
    end if;
    -- Placing bonus: once per participant (one row per participant, D-039).
    if v_pts.bonus_points <> 0 then
      insert into public.points_ledger
        (profile_id, points, source_type, source_id, term_id, reason, awarded_by, approved_by)
      values (v_p.profile_id, v_pts.bonus_points, 'bonus', p_performance_id, public.current_term_id(),
              v_pts.bonus_key, v_perf.submitted_by, auth.uid());
    end if;
    insert into public.member_notifications (profile_id, title, body, url)
    values (v_p.profile_id, 'Persembahan diluluskan',
            v_perf.name || ': +' || (v_pts.part_points + v_pts.bonus_points) || ' mata', '/points');
    v_total := v_total + v_pts.part_points + v_pts.bonus_points;
  end loop;
  update public.performances
  set status = 'approved', approved_by = auth.uid(), approved_at = now(),
      review_note = nullif(left(trim(coalesce(p_note, '')), 1000), '')
  where id = p_performance_id;
  perform public.set_review_bypass(false);
  return v_total;
end;
$$;

create function public.reverse_performance(p_performance_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry public.points_ledger%rowtype;
begin
  if not public.has_permission('super_admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.performances where id = p_performance_id and status = 'approved') then
    raise exception 'not_approved' using errcode = 'P0001';
  end if;
  for v_entry in
    select l.* from public.points_ledger l
    where l.source_type in ('performance', 'bonus') and l.source_id = p_performance_id
      and not exists (select 1 from public.points_ledger r where r.reverses_id = l.id)
  loop
    insert into public.points_ledger
      (profile_id, points, source_type, source_id, term_id, reason, awarded_by, approved_by, reverses_id)
    values (v_entry.profile_id, -v_entry.points, 'reversal', p_performance_id, v_entry.term_id,
            left(trim(p_reason), 300), auth.uid(), auth.uid(), v_entry.id);
  end loop;
  perform public.set_review_bypass(true);
  update public.performance_participants set computed_points = null where performance_id = p_performance_id;
  update public.performances
  set status = 'active', approved_by = null, approved_at = null, review_note = left(trim(p_reason), 1000)
  where id = p_performance_id;
  perform public.set_review_bypass(false);
end;
$$;

-- ---------------------------------------------------------------------------
-- Leaderboard (D-041). Opted-out members appear without name, photo or id.
-- ---------------------------------------------------------------------------
create function public.leaderboard(p_all_time boolean default false, p_year smallint default null, p_limit int default 50)
returns table (
  rank int, profile_id uuid, full_name text, photo_path text, avatar_url text,
  year_of_study smallint, points int, is_me boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with totals as (
    select p.id, p.full_name, p.photo_path, p.avatar_url, p.year_of_study, p.leaderboard_opt_out,
           coalesce(sum(l.points) filter (where p_all_time or l.term_id = public.current_term_id()), 0)::int as pts
    from public.profiles p
    left join public.points_ledger l on l.profile_id = p.id
    where p.status = 'active' and p.permission_level <> 'viewer' and p.pdpa_consent_at is not null
      and (p_year is null or p.year_of_study = p_year)
    group by p.id
  ),
  ranked as (
    select t.*, (rank() over (order by t.pts desc))::int as rk
    from totals t
    where t.pts > 0 or t.id = auth.uid()
  )
  select r.rk,
         case when not r.leaderboard_opt_out or r.id = auth.uid() then r.id end,
         case when not r.leaderboard_opt_out or r.id = auth.uid() then r.full_name end,
         case when not r.leaderboard_opt_out or r.id = auth.uid() then r.photo_path end,
         case when not r.leaderboard_opt_out or r.id = auth.uid() then r.avatar_url end,
         r.year_of_study, r.pts, r.id = auth.uid()
  from ranked r
  where public.has_permission('viewer') and (r.rk <= p_limit or r.id = auth.uid())
  order by r.rk, r.full_name;
$$;

-- ---------------------------------------------------------------------------
-- Points statements
-- ---------------------------------------------------------------------------

-- Records a statement for the signed-in member and returns its id + snapshot.
create function public.issue_points_statement()
returns public.points_statements
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.points_statements%rowtype;
  v_term public.terms%rowtype;
begin
  if not public.has_permission('viewer') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_term from public.terms where is_current;
  insert into public.points_statements
    (profile_id, member_name, term_id, term_name, term_total, lifetime_total, entry_count, signed_by)
  select p.id, p.full_name, v_term.id, v_term.name,
         coalesce((select sum(points) from public.points_ledger where profile_id = p.id and term_id = v_term.id), 0),
         coalesce((select sum(points) from public.points_ledger where profile_id = p.id), 0),
         (select count(*) from public.points_ledger where profile_id = p.id),
         (select pr.full_name from public.title_assignments ta
          join public.titles t on t.id = ta.title_id
          join public.profiles pr on pr.id = ta.profile_id
          where ta.term_id = v_term.id and t.name_ms = 'Setiausaha'
          order by ta.created_at limit 1)
  from public.profiles p where p.id = auth.uid()
  returning * into v_row;
  return v_row;
end;
$$;

-- Public check for /verify/<id>: only name, term, totals, date and signer (D-042).
create function public.verify_points_statement(p_id uuid)
returns table (
  member_name text, term_name text, term_total int, lifetime_total int,
  entry_count int, signed_by text, generated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select member_name, term_name, term_total, lifetime_total, entry_count, signed_by, generated_at
  from public.points_statements where id = p_id;
$$;

-- ---------------------------------------------------------------------------
-- Posts: program audience (Project Directors post to their own program)
-- ---------------------------------------------------------------------------
alter table public.posts
  add constraint posts_program_id_fkey foreign key (program_id) references public.programs (id) on delete cascade;

drop policy "posts: read visible" on public.posts;
drop policy "posts: exco write own" on public.posts;
drop policy "posts: author or exco_admin update" on public.posts;
drop policy "posts: author or exco_admin delete" on public.posts;

create policy "posts: read visible" on public.posts
  for select to authenticated
  using (
    author_id = (select auth.uid())
    or (select public.has_permission('exco_admin'))
    or (status = 'published' and not hidden and (
          (audience = 'all' and (select public.has_permission('viewer')))
          or (audience = 'exco' and (select public.has_permission('exco')))
          or (audience = 'program' and public.can_see_program(program_id))
        ))
  );
-- Who may write a post with this audience: exco for all/exco; exco or the
-- program's director for a program post.
create function public.can_post_to(p_audience public.post_audience, p_program_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_audience
    when 'program' then p_program_id is not null
                        and (public.has_permission('exco') or public.is_program_director(p_program_id))
    else public.has_permission('exco')
  end;
$$;
create policy "posts: write own" on public.posts
  for insert to authenticated
  with check (author_id = (select auth.uid()) and public.can_post_to(audience, program_id));
create policy "posts: author or exco_admin update" on public.posts
  for update to authenticated
  using ((author_id = (select auth.uid()) and public.can_post_to(audience, program_id))
         or (select public.has_permission('exco_admin')))
  with check ((author_id = (select auth.uid()) and public.can_post_to(audience, program_id))
              or (select public.has_permission('exco_admin')));
create policy "posts: author or exco_admin delete" on public.posts
  for delete to authenticated
  using ((author_id = (select auth.uid()) and public.can_post_to(audience, program_id))
         or (select public.has_permission('exco_admin')));
grant update (program_id) on public.posts to authenticated;

create or replace function public.can_edit_post(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.posts p
    where p.id = p_post_id
      and ((p.author_id = auth.uid() and public.can_post_to(p.audience, p.program_id))
           or public.has_permission('exco_admin'))
  );
$$;

create or replace function public.push_recipients(p_post_id uuid)
returns table (endpoint text, p256dh text, auth text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.endpoint, s.p256dh, s.auth
  from public.push_subscriptions s
  join public.profiles pr on pr.id = s.profile_id and pr.status = 'active'
  join public.posts p on p.id = p_post_id
  where s.profile_id is distinct from p.author_id
    and (p.audience = 'all'
         or (p.audience = 'exco' and public.effective_permission_of(s.profile_id) >= 'exco')
         or (p.audience = 'program' and (
               public.effective_permission_of(s.profile_id) >= 'exco'
               or exists (select 1 from public.programs g where g.id = p.program_id and g.director_id = s.profile_id)
               or exists (select 1 from public.program_roles r where r.program_id = p.program_id and r.profile_id = s.profile_id))));
$$;

-- Dispatcher: also wake up for direct member notifications.
create or replace function public.request_push_dispatch()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if not exists (select 1 from public.notification_outbox where sent_at is null and attempts < 5)
     and not exists (select 1 from public.member_notifications where sent_at is null and attempts < 5) then
    return;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'site_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_dispatch_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  perform net.http_post(
    url := rtrim(v_url, '/') || '/api/push/dispatch',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb
  );
end;
$$;

-- Push subscriptions of one member (server only, for direct notifications).
create function public.member_push_subscriptions(p_profile_id uuid)
returns table (endpoint text, p256dh text, auth text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.endpoint, s.p256dh, s.auth
  from public.push_subscriptions s
  join public.profiles pr on pr.id = s.profile_id and pr.status = 'active'
  where s.profile_id = p_profile_id;
$$;

-- ---------------------------------------------------------------------------
-- Row-Level Security
-- ---------------------------------------------------------------------------
alter table public.programs enable row level security;
alter table public.program_roles enable row level security;
alter table public.performances enable row level security;
alter table public.performance_participants enable row level security;
alter table public.performance_media enable row level security;
alter table public.points_statements enable row level security;
alter table public.member_notifications enable row level security;

-- programs: every active member can see programs exist; exco create and edit
-- details while preparing; workflow changes only through the functions above.
create policy "programs: active members read" on public.programs
  for select to authenticated using ((select public.has_permission('viewer')));
create policy "programs: exco create" on public.programs
  for insert to authenticated
  with check ((select public.has_permission('exco')) and created_by = (select auth.uid())
              and status in ('planning', 'active'));
create policy "programs: exco edit while preparing" on public.programs
  for update to authenticated
  using ((select public.has_permission('exco')) and status in ('planning', 'active'))
  with check ((select public.has_permission('exco')) and status in ('planning', 'active'));
create policy "programs: exco_admin delete unapproved" on public.programs
  for delete to authenticated
  using ((select public.has_permission('exco_admin')) and status <> 'approved');
grant select, delete on public.programs to authenticated;
grant insert (name, description, start_date, end_date, director_id, status, created_by) on public.programs to authenticated;
grant update (name, description, start_date, end_date, director_id) on public.programs to authenticated;

-- program_roles: your own rows; the director and exco see the whole program.
create policy "program_roles: read" on public.program_roles
  for select to authenticated
  using (profile_id = (select auth.uid())
         or (select public.has_permission('exco'))
         or public.is_program_director(program_id));
create policy "program_roles: director or exco insert" on public.program_roles
  for insert to authenticated
  with check (public.is_program_director(program_id) or (select public.has_permission('exco')));
create policy "program_roles: director or exco update" on public.program_roles
  for update to authenticated
  using (public.is_program_director(program_id) or (select public.has_permission('exco')))
  with check (public.is_program_director(program_id) or (select public.has_permission('exco')));
create policy "program_roles: director or exco delete" on public.program_roles
  for delete to authenticated
  using (public.is_program_director(program_id) or (select public.has_permission('exco')));
grant select, delete on public.program_roles to authenticated;
grant insert (program_id, profile_id, role_key, effort, note) on public.program_roles to authenticated;
grant update (role_key, effort, note) on public.program_roles to authenticated;

-- performances: approved ones are visible to everyone (portfolio); trainers and
-- above see and record all of them.
create policy "performances: read" on public.performances
  for select to authenticated
  using ((status = 'approved' and (select public.has_permission('viewer')))
         or (select public.has_permission('trainer')));
create policy "performances: trainer create" on public.performances
  for insert to authenticated
  with check ((select public.has_permission('trainer')) and created_by = (select auth.uid())
              and status in ('planning', 'active'));
create policy "performances: trainer edit while preparing" on public.performances
  for update to authenticated
  using ((select public.has_permission('trainer')) and status in ('planning', 'active'))
  with check ((select public.has_permission('trainer')) and status in ('planning', 'active'));
create policy "performances: exco_admin delete unapproved" on public.performances
  for delete to authenticated
  using ((select public.has_permission('exco_admin')) and status <> 'approved');
grant select, delete on public.performances to authenticated;
grant insert (name, date, venue, organiser, type, "placing", status, created_by) on public.performances to authenticated;
grant update (name, date, venue, organiser, type, "placing") on public.performances to authenticated;

create policy "performance_participants: read" on public.performance_participants
  for select to authenticated
  using (exists (select 1 from public.performances p where p.id = performance_id));
create policy "performance_participants: trainer insert" on public.performance_participants
  for insert to authenticated with check ((select public.has_permission('trainer')));
create policy "performance_participants: trainer update" on public.performance_participants
  for update to authenticated
  using ((select public.has_permission('trainer'))) with check ((select public.has_permission('trainer')));
create policy "performance_participants: trainer delete" on public.performance_participants
  for delete to authenticated using ((select public.has_permission('trainer')));
grant select, delete on public.performance_participants to authenticated;
grant insert (performance_id, profile_id, part) on public.performance_participants to authenticated;
grant update (part) on public.performance_participants to authenticated;

create policy "performance_media: read" on public.performance_media
  for select to authenticated
  using (exists (select 1 from public.performances p where p.id = performance_id));
create policy "performance_media: trainer insert" on public.performance_media
  for insert to authenticated with check ((select public.has_permission('trainer')));
create policy "performance_media: trainer update" on public.performance_media
  for update to authenticated
  using ((select public.has_permission('trainer'))) with check ((select public.has_permission('trainer')));
create policy "performance_media: trainer delete" on public.performance_media
  for delete to authenticated using ((select public.has_permission('trainer')));
grant select, insert, delete on public.performance_media to authenticated;
grant update (display_order) on public.performance_media to authenticated;

-- points_statements: your own; created only by issue_points_statement().
create policy "points_statements: own" on public.points_statements
  for select to authenticated using (profile_id = (select auth.uid()));
grant select on public.points_statements to authenticated;

-- member_notifications: server only (no policies, no grants).

grant all on public.programs, public.program_roles, public.performances, public.performance_participants,
  public.performance_media, public.points_statements, public.member_notifications to service_role;

-- Storage: performance photos (private, signed URLs).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('performance-media', 'performance-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "performance-media: read with performance" on storage.objects
  for select to authenticated
  using (bucket_id = 'performance-media'
         and exists (select 1 from public.performances p where p.id::text = (storage.foldername(name))[1]));
create policy "performance-media: trainer upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'performance-media' and (select public.has_permission('trainer'))
              and exists (select 1 from public.performances p where p.id::text = (storage.foldername(name))[1]));
create policy "performance-media: trainer delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'performance-media' and (select public.has_permission('trainer')));

-- ---------------------------------------------------------------------------
-- Function privileges (closed by default, D-034)
-- ---------------------------------------------------------------------------
grant execute on function public.is_program_director(uuid) to authenticated;
grant execute on function public.can_see_program(uuid) to authenticated;
grant execute on function public.can_post_to(public.post_audience, uuid) to authenticated;
grant execute on function public.program_role_points(text, public.effort_level) to authenticated;
grant execute on function public.submit_program(uuid) to authenticated;
grant execute on function public.return_program(uuid, text, boolean) to authenticated;
grant execute on function public.review_set_effort(uuid, public.effort_level) to authenticated;
grant execute on function public.approve_program(uuid, text) to authenticated;
grant execute on function public.reverse_program(uuid, text) to authenticated;
grant execute on function public.submit_performance(uuid) to authenticated;
grant execute on function public.return_performance(uuid, text, boolean) to authenticated;
grant execute on function public.approve_performance(uuid, text) to authenticated;
grant execute on function public.reverse_performance(uuid, text) to authenticated;
grant execute on function public.leaderboard(boolean, smallint, int) to authenticated;
grant execute on function public.issue_points_statement() to authenticated;
grant execute on function public.verify_points_statement(uuid) to anon, authenticated;
-- can_edit_post was replaced above; keep its grant.
grant execute on function public.can_edit_post(uuid) to authenticated;
