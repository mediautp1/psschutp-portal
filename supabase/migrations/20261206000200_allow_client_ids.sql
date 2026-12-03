-- Allow inserting rows with a chosen id (as posts already allow). Harmless with
-- random UUIDs, and lets tests and the app refer to a row straight after creating it.
grant insert (id) on public.programs to authenticated;
grant insert (id) on public.performances to authenticated;
