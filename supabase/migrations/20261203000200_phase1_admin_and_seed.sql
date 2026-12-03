-- Phase 1: admin functions, member directory, avatar storage, and the starting
-- reference data (titles, silat levels, settings, first term).

-- ---------------------------------------------------------------------------
-- Internal helper: a given member's effective permission (base level or highest
-- current-term title). Used to stop admins from acting on people above them.
-- Not callable from the app.
-- ---------------------------------------------------------------------------
create function public.effective_permission_of(p_profile_id uuid)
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
  where p.id = p_profile_id;
$$;
revoke execute on function public.effective_permission_of(uuid) from public, anon, authenticated;

-- Raises unless the caller is at least `min_level` and outranks or equals the
-- target member. Nobody may use these functions on themselves.
create function public.assert_can_manage(p_profile_id uuid, min_level public.permission_level)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_permission(min_level) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_profile_id = auth.uid() then
    raise exception 'You cannot change your own account here' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_profile_id) then
    raise exception 'Member not found' using errcode = 'P0002';
  end if;
  if public.effective_permission_of(p_profile_id) > public.current_permission() then
    raise exception 'You cannot change a member with a higher level than yours'
      using errcode = '42501';
  end if;
end;
$$;
revoke execute on function public.assert_can_manage(uuid, public.permission_level) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Admin functions (called from server actions)
-- ---------------------------------------------------------------------------

-- Secretary approves a pending sign-up.
create function public.approve_member(p_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_can_manage(p_profile_id, 'exco_admin');
  update public.profiles
  set status = 'active', joined_at = coalesce(joined_at, now())
  where id = p_profile_id and status = 'pending';
  if not found then
    raise exception 'This member is not pending' using errcode = 'P0001';
  end if;
end;
$$;

-- Secretary rejects a pending sign-up: the account is deleted (PDPA: we don't keep
-- data of people who are not members). They can sign up again later.
create function public.reject_member(p_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_can_manage(p_profile_id, 'exco_admin');
  if not exists (select 1 from public.profiles where id = p_profile_id and status = 'pending') then
    raise exception 'Only pending sign-ups can be rejected' using errcode = 'P0001';
  end if;
  delete from auth.users where id = p_profile_id;
end;
$$;

-- Change status: active / alumni / suspended (pending only via sign-up).
create function public.set_member_status(p_profile_id uuid, p_status public.member_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_can_manage(p_profile_id, 'exco_admin');
  if p_status = 'pending' then
    raise exception 'A member cannot be set back to pending' using errcode = 'P0001';
  end if;
  update public.profiles
  set status = p_status,
      joined_at = case when p_status = 'active' then coalesce(joined_at, now()) else joined_at end
  where id = p_profile_id;
end;
$$;

-- Change a member's base permission level (titles add to it). You can't grant a
-- level above your own.
create function public.set_base_permission(p_profile_id uuid, p_level public.permission_level)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_can_manage(p_profile_id, 'exco_admin');
  if p_level > public.current_permission() then
    raise exception 'You cannot grant a level higher than your own' using errcode = '42501';
  end if;
  update public.profiles set permission_level = p_level where id = p_profile_id;
end;
$$;

-- Trainers and above record a member's silat level.
create function public.set_silat_level(p_profile_id uuid, p_silat_level_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('trainer') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.profiles set silat_level_id = p_silat_level_id where id = p_profile_id;
  if not found then
    raise exception 'Member not found' using errcode = 'P0002';
  end if;
end;
$$;

-- Make a term the current one (and the previous one not current) in one step.
create function public.set_current_term(p_term_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('exco_admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.terms where id = p_term_id) then
    raise exception 'Term not found' using errcode = 'P0002';
  end if;
  update public.terms set is_current = false where is_current and id <> p_term_id;
  update public.terms set is_current = true where id = p_term_id;
end;
$$;

-- Member directory: what members may see about each other. Phone only when the
-- member allows it; no student ID, emergency contact or other private fields (D-015).
create function public.directory_members()
returns table (
  id uuid,
  full_name text,
  email text,
  phone text,
  photo_path text,
  avatar_url text,
  programme text,
  year_of_study smallint,
  silat_level_id uuid,
  status public.member_status
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.email,
         case when p.show_phone then p.phone end,
         p.photo_path, p.avatar_url, p.programme, p.year_of_study, p.silat_level_id, p.status
  from public.profiles p
  where public.has_permission('viewer')
    and p.status in ('active', 'alumni')
    and p.pdpa_consent_at is not null;
$$;

revoke execute on function public.approve_member(uuid) from public, anon;
revoke execute on function public.reject_member(uuid) from public, anon;
revoke execute on function public.set_member_status(uuid, public.member_status) from public, anon;
revoke execute on function public.set_base_permission(uuid, public.permission_level) from public, anon;
revoke execute on function public.set_silat_level(uuid, uuid) from public, anon;
revoke execute on function public.set_current_term(uuid) from public, anon;
revoke execute on function public.directory_members() from public, anon;
grant execute on function public.approve_member(uuid) to authenticated;
grant execute on function public.reject_member(uuid) to authenticated;
grant execute on function public.set_member_status(uuid, public.member_status) to authenticated;
grant execute on function public.set_base_permission(uuid, public.permission_level) to authenticated;
grant execute on function public.set_silat_level(uuid, uuid) to authenticated;
grant execute on function public.set_current_term(uuid) to authenticated;
grant execute on function public.directory_members() to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: avatars (private bucket, signed URLs; any active member may view,
-- each member writes only inside their own folder "<user id>/...").
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "avatars: active members read" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars'
         and ((select public.has_permission('viewer'))
              or (storage.foldername(name))[1] = (select auth.uid())::text));
create policy "avatars: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Starting data (real reference data, not demo data). Exco can edit all of it.
-- ---------------------------------------------------------------------------

insert into public.settings default values;

insert into public.silat_levels (name, display_order) values
  ('Peringkat 1', 1), ('Peringkat 2', 2), ('Peringkat 3', 3), ('Peringkat 4', 4);

insert into public.terms (name, start_date, end_date, is_current)
values ('Sesi 2026/2027', '2026-09-01', '2027-08-31', true);

-- Titles, parents first so the org-chart tree can link to them.
insert into public.titles (name_ms, name_en, permission_level, bureau, display_order) values
  ('Penasihat', 'Advisor', 'viewer', null, 10);

insert into public.titles (name_ms, name_en, permission_level, bureau, display_order, parent_title_id)
select v.name_ms, v.name_en, v.lvl::public.permission_level, v.bureau, v.ord,
       (select id from public.titles where name_ms = v.parent)
from (values
  ('Yang Dipertua', 'President', 'exco_admin', null, 20, 'Penasihat')
) as v(name_ms, name_en, lvl, bureau, ord, parent);

insert into public.titles (name_ms, name_en, permission_level, bureau, display_order, parent_title_id)
select v.name_ms, v.name_en, v.lvl::public.permission_level, v.bureau, v.ord,
       (select id from public.titles where name_ms = v.parent)
from (values
  ('Naib Yang Dipertua', 'Vice President', 'exco_admin', null, 30, 'Yang Dipertua'),
  ('Tech Lead', 'Tech Lead', 'super_admin', null, 35, 'Yang Dipertua')
) as v(name_ms, name_en, lvl, bureau, ord, parent);

insert into public.titles (name_ms, name_en, permission_level, bureau, display_order, parent_title_id)
select v.name_ms, v.name_en, v.lvl::public.permission_level, v.bureau, v.ord,
       (select id from public.titles where name_ms = v.parent)
from (values
  ('Setiausaha', 'Secretary', 'exco_admin', null, 40, 'Naib Yang Dipertua'),
  ('Bendahari', 'Treasurer', 'exco', null, 50, 'Naib Yang Dipertua'),
  ('Ketua Biro Latihan', 'Head of Training Bureau', 'exco', 'Latihan', 60, 'Naib Yang Dipertua'),
  ('Ketua Biro Publisiti & Multimedia', 'Head of Publicity & Multimedia Bureau', 'exco', 'Publisiti & Multimedia', 61, 'Naib Yang Dipertua'),
  ('Ketua Biro Kebajikan', 'Head of Welfare Bureau', 'exco', 'Kebajikan', 62, 'Naib Yang Dipertua'),
  ('Ketua Biro Program', 'Head of Programme Bureau', 'exco', 'Program', 63, 'Naib Yang Dipertua')
) as v(name_ms, name_en, lvl, bureau, ord, parent);

insert into public.titles (name_ms, name_en, permission_level, bureau, display_order, parent_title_id)
select v.name_ms, v.name_en, v.lvl::public.permission_level, v.bureau, v.ord,
       (select id from public.titles where name_ms = v.parent)
from (values
  ('Penolong Setiausaha', 'Assistant Secretary', 'exco', null, 41, 'Setiausaha'),
  ('Penolong Bendahari', 'Assistant Treasurer', 'exco', null, 51, 'Bendahari'),
  ('Jurulatih', 'Trainer', 'trainer', 'Latihan', 70, 'Ketua Biro Latihan'),
  ('Ahli Biro', 'Bureau Member', 'member', null, 80, 'Naib Yang Dipertua'),
  ('Ahli', 'Member', 'member', null, 90, null)
) as v(name_ms, name_en, lvl, bureau, ord, parent);
