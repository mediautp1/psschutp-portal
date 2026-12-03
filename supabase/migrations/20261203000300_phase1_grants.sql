-- Explicit table privileges for the Data API roles.
--
-- This Supabase project does NOT automatically expose new tables to `anon` /
-- `authenticated` (the safer setting), so every migration that creates a table
-- must GRANT what the app needs. Privileges say what kind of statement a role may
-- run at all; the RLS policies then decide which rows (D-016).
-- `anon` (signed-out visitors) gets nothing.

grant select on public.silat_levels, public.terms, public.titles, public.profiles,
  public.title_assignments, public.settings, public.audit_log to authenticated;

grant insert, update, delete on public.silat_levels to authenticated;
grant insert on public.terms to authenticated;                 -- update: column grant in 000100
grant insert, update on public.titles to authenticated;
grant insert, delete on public.title_assignments to authenticated;
grant update (class_days, class_start_time, class_end_time, default_venue,
              checkin_open_minutes_before, late_after_minutes, checkin_close_minutes_after,
              attendance_warning_threshold)
  on public.settings to authenticated;

-- Server-side admin code (service role key) bypasses RLS and needs full access.
grant all on public.silat_levels, public.terms, public.titles, public.profiles,
  public.title_assignments, public.settings, public.audit_log to service_role;
