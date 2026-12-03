-- One SELECT policy on profiles instead of two (Supabase advisor: multiple
-- permissive policies are evaluated separately for every row).
drop policy "profiles: read own row" on public.profiles;
drop policy "profiles: exco_admin reads all" on public.profiles;

create policy "profiles: read own row, exco_admin reads all" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.has_permission('exco_admin')));
