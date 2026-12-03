-- Phase 1: members, terms, titles, settings, audit log, and the permission functions
-- that every Row-Level Security policy uses.
--
-- Read docs/DECISIONS.md (D-011..D-016) for why some things look the way they do.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

-- Lowest to highest. The order matters: `>=` comparisons rely on it.
create type public.permission_level as enum (
  'viewer', 'member', 'trainer', 'exco', 'exco_admin', 'super_admin'
);

create type public.member_status as enum ('pending', 'active', 'alumni', 'suspended');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Keeps updated_at current on every UPDATE.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.silat_levels (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 60),
  display_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.terms (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(name) between 1 and 60),
  start_date date not null,
  end_date date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date > start_date)
);
-- Only one term can be current.
create unique index terms_only_one_current on public.terms (is_current) where is_current;

create table public.titles (
  id uuid primary key default gen_random_uuid(),
  name_ms text not null check (length(name_ms) between 1 and 80),
  name_en text not null check (length(name_en) between 1 and 80),
  permission_level public.permission_level not null default 'member',
  bureau text,
  parent_title_id uuid references public.titles (id) on delete set null,
  display_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (parent_title_id is distinct from id)
);
create index titles_parent_idx on public.titles (parent_title_id);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '' check (length(full_name) <= 120),
  student_id text unique check (length(student_id) between 3 and 20),
  programme text check (length(programme) <= 120),
  year_of_study smallint check (year_of_study between 1 and 6),
  -- Stored normalised, e.g. +60123456789 (see lib/phone.ts).
  phone text check (phone ~ '^\+60[0-9]{8,10}$'),
  show_phone boolean not null default true,
  emergency_name text check (length(emergency_name) <= 120),
  emergency_phone text check (emergency_phone ~ '^\+60[0-9]{8,10}$'),
  -- Path in the `avatars` bucket, e.g. "<user id>/1733200000000.webp".
  photo_path text,
  -- Picture from Google, used until the member uploads their own photo (D-014).
  avatar_url text,
  silat_level_id uuid references public.silat_levels (id) on delete set null,
  status public.member_status not null default 'pending',
  permission_level public.permission_level not null default 'member',
  locale text not null default 'ms' check (locale in ('ms', 'en')),
  leaderboard_opt_out boolean not null default false,
  -- Set when onboarding is finished; null means "profile incomplete".
  pdpa_consent_at timestamptz,
  -- Set when the Secretary approves the member.
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_status_idx on public.profiles (status);
create index profiles_silat_level_idx on public.profiles (silat_level_id);

create table public.title_assignments (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  title_id uuid not null references public.titles (id) on delete cascade,
  term_id uuid not null references public.terms (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (profile_id, title_id, term_id)
);
create index title_assignments_title_idx on public.title_assignments (title_id);
create index title_assignments_term_idx on public.title_assignments (term_id);

-- One row only (the `singleton` column can only ever be true, and it is unique).
create table public.settings (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  -- ISO weekday numbers: 1 = Monday ... 7 = Sunday. Default Tuesday and Wednesday.
  class_days smallint[] not null default '{2,3}'
    check (class_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  class_start_time time not null default '21:00',
  class_end_time time not null default '23:00',
  default_venue text not null default 'Gelanggang PSSCHUTP',
  checkin_open_minutes_before int not null default 15 check (checkin_open_minutes_before between 0 and 240),
  late_after_minutes int not null default 0 check (late_after_minutes between 0 and 240),
  checkin_close_minutes_after int not null default 30 check (checkin_close_minutes_after between 0 and 480),
  attendance_warning_threshold int not null default 50 check (attendance_warning_threshold between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (class_end_time > class_start_time)
);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  table_name text not null,
  row_id uuid,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);
create index audit_log_table_at_idx on public.audit_log (table_name, at desc);
create index audit_log_actor_idx on public.audit_log (actor_id);
create index audit_log_at_idx on public.audit_log (at desc);

-- updated_at triggers
create trigger set_updated_at before update on public.silat_levels
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.terms
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.titles
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Permission functions (used by every policy). Mirrored for the UI in
-- lib/permissions.ts, but the database is what actually enforces them.
-- ---------------------------------------------------------------------------

-- Highest of: the member's base level and the levels of all titles they hold in
-- the current term. NULL when not signed in or not an active member.
create function public.current_permission()
returns public.permission_level
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(
    p.permission_level,
    (
      select max(t.permission_level)
      from public.title_assignments ta
      join public.titles t on t.id = ta.title_id
      join public.terms tm on tm.id = ta.term_id
      where ta.profile_id = p.id and tm.is_current
    )
  )
  from public.profiles p
  where p.id = auth.uid() and p.status = 'active';
$$;

-- True when the signed-in, active member has at least `min_level`.
create function public.has_permission(min_level public.permission_level)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_permission() >= min_level, false);
$$;

-- The current term's id (or NULL if none is set).
create function public.current_term_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.terms where is_current;
$$;

revoke execute on function public.current_permission() from public, anon;
revoke execute on function public.has_permission(public.permission_level) from public, anon;
revoke execute on function public.current_term_id() from public, anon;
grant execute on function public.current_permission() to authenticated;
grant execute on function public.has_permission(public.permission_level) to authenticated;
grant execute on function public.current_term_id() to authenticated;

-- ---------------------------------------------------------------------------
-- New sign-ups: every new auth user gets a pending member profile (D-012).
-- ---------------------------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Audit log: a generic trigger that records who changed what.
-- ---------------------------------------------------------------------------

create function public.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row_id uuid;
begin
  if tg_op = 'DELETE' then
    v_row_id := (to_jsonb(old) ->> 'id')::uuid;
  else
    v_row_id := (to_jsonb(new) ->> 'id')::uuid;
  end if;

  insert into public.audit_log (actor_id, action, table_name, row_id, before, after)
  values (
    -- auth.uid() is NULL for changes made from the dashboard or migrations.
    (select id from public.profiles where id = auth.uid()),
    lower(tg_op),
    tg_table_name,
    v_row_id,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return null;
end;
$$;

revoke execute on function public.audit_row() from public, anon, authenticated;

-- profiles: only status / permission changes and deletions (not every profile edit).
create trigger audit_profiles_update
  after update on public.profiles
  for each row
  when (old.status is distinct from new.status
        or old.permission_level is distinct from new.permission_level)
  execute function public.audit_row();
create trigger audit_profiles_delete
  after delete on public.profiles
  for each row execute function public.audit_row();

create trigger audit_title_assignments
  after insert or update or delete on public.title_assignments
  for each row execute function public.audit_row();
create trigger audit_settings
  after insert or update or delete on public.settings
  for each row execute function public.audit_row();

-- ---------------------------------------------------------------------------
-- Row-Level Security
-- ---------------------------------------------------------------------------

alter table public.silat_levels enable row level security;
alter table public.terms enable row level security;
alter table public.titles enable row level security;
alter table public.profiles enable row level security;
alter table public.title_assignments enable row level security;
alter table public.settings enable row level security;
alter table public.audit_log enable row level security;

-- Signed-out visitors get nothing from any of these tables.
revoke all on public.silat_levels, public.terms, public.titles, public.profiles,
  public.title_assignments, public.settings, public.audit_log from anon;

-- silat_levels: everyone active reads; exco_admin edits.
create policy "silat_levels: active members read" on public.silat_levels
  for select to authenticated using ((select public.has_permission('viewer')));
create policy "silat_levels: exco_admin insert" on public.silat_levels
  for insert to authenticated with check ((select public.has_permission('exco_admin')));
create policy "silat_levels: exco_admin update" on public.silat_levels
  for update to authenticated
  using ((select public.has_permission('exco_admin'))) with check ((select public.has_permission('exco_admin')));
create policy "silat_levels: exco_admin delete" on public.silat_levels
  for delete to authenticated using ((select public.has_permission('exco_admin')));

-- terms: everyone active reads; exco_admin edits. Switching the current term goes
-- through set_current_term() so there is never a moment with two current terms.
create policy "terms: active members read" on public.terms
  for select to authenticated using ((select public.has_permission('viewer')));
create policy "terms: exco_admin insert" on public.terms
  for insert to authenticated
  with check ((select public.has_permission('exco_admin')) and not is_current);
create policy "terms: exco_admin update" on public.terms
  for update to authenticated
  using ((select public.has_permission('exco_admin'))) with check ((select public.has_permission('exco_admin')));
-- Clients may edit only these columns; is_current changes via set_current_term().
revoke update on public.terms from authenticated;
grant update (name, start_date, end_date) on public.terms to authenticated;
revoke delete on public.terms from authenticated;

-- titles: everyone active reads; exco_admin edits, but only titles at or below
-- their own level, so nobody can create or promote a title above themselves.
create policy "titles: active members read" on public.titles
  for select to authenticated using ((select public.has_permission('viewer')));
create policy "titles: exco_admin insert" on public.titles
  for insert to authenticated
  with check ((select public.has_permission('exco_admin'))
              and permission_level <= (select public.current_permission()));
create policy "titles: exco_admin update" on public.titles
  for update to authenticated
  using ((select public.has_permission('exco_admin'))
         and permission_level <= (select public.current_permission()))
  with check ((select public.has_permission('exco_admin'))
              and permission_level <= (select public.current_permission()));

-- title_assignments: everyone active reads (org chart); exco_admin assigns titles at
-- or below their own level.
create policy "title_assignments: active members read" on public.title_assignments
  for select to authenticated using ((select public.has_permission('viewer')));
create policy "title_assignments: exco_admin insert" on public.title_assignments
  for insert to authenticated
  with check (
    (select public.has_permission('exco_admin'))
    and (select t.permission_level from public.titles t where t.id = title_id)
        <= (select public.current_permission())
  );
create policy "title_assignments: exco_admin delete" on public.title_assignments
  for delete to authenticated
  using (
    (select public.has_permission('exco_admin'))
    and (select t.permission_level from public.titles t where t.id = title_id)
        <= (select public.current_permission())
  );

-- profiles: you always see your own row (even while pending). exco_admin sees
-- everyone, because approving members needs the full details. Other members see
-- each other through directory_members(), which hides private fields (D-015).
create policy "profiles: read own row" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: exco_admin reads all" on public.profiles
  for select to authenticated using ((select public.has_permission('exco_admin')));
create policy "profiles: update own row" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Members may only change these columns on their own row. Status, permission
-- level, silat level and email change only through the admin functions.
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, student_id, programme, year_of_study, phone, show_phone,
              emergency_name, emergency_phone, photo_path, locale,
              leaderboard_opt_out, pdpa_consent_at)
  on public.profiles to authenticated;

-- settings: everyone active reads (class times); super_admin edits.
create policy "settings: active members read" on public.settings
  for select to authenticated using ((select public.has_permission('viewer')));
create policy "settings: super_admin update" on public.settings
  for update to authenticated
  using ((select public.has_permission('super_admin'))) with check ((select public.has_permission('super_admin')));
revoke insert, delete on public.settings from authenticated;

-- audit_log: super_admin reads; nobody writes directly (only the trigger).
create policy "audit_log: super_admin reads" on public.audit_log
  for select to authenticated using ((select public.has_permission('super_admin')));
revoke insert, update, delete on public.audit_log from authenticated;
