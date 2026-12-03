-- Phase 3: announcement feed (posts, photos, reactions, comments), scheduled
-- publishing and web push notifications. See docs/DECISIONS.md D-028..D-034.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.post_category as enum ('latihan', 'program', 'persembahan', 'makluman', 'pencapaian');
create type public.post_audience as enum ('all', 'exco', 'program');
create type public.post_status as enum ('draft', 'scheduled', 'published');
create type public.reaction_type as enum ('like', 'love', 'salute', 'fire');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (length(body) between 1 and 5000),
  category public.post_category not null default 'makluman',
  audience public.post_audience not null default 'all',
  -- For audience = 'program'. The foreign key to programs is added in Phase 4.
  program_id uuid,
  pinned boolean not null default false,
  status public.post_status not null default 'draft',
  publish_at timestamptz,
  published_at timestamptz,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (audience <> 'program' or program_id is not null),
  check (status <> 'scheduled' or publish_at is not null)
);
create index posts_feed_idx on public.posts (status, published_at desc);
create index posts_author_idx on public.posts (author_id);
create index posts_program_idx on public.posts (program_id);
create index posts_scheduled_idx on public.posts (publish_at) where status = 'scheduled';

create table public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  -- Path in the post-media bucket: "<post id>/<random>.webp"
  storage_path text not null unique,
  width int not null check (width between 1 and 10000),
  height int not null check (height between 1 and 10000),
  display_order int not null default 0,
  created_at timestamptz not null default now()
);
create index post_media_post_idx on public.post_media (post_id, display_order);

create table public.post_reactions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  type public.reaction_type not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (post_id, profile_id)
);
create index post_reactions_profile_idx on public.post_reactions (profile_id);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index post_comments_post_idx on public.post_comments (post_id, created_at);
create index post_comments_profile_idx on public.post_comments (profile_id, created_at desc);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://'),
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_profile_idx on public.push_subscriptions (profile_id);

-- Posts waiting for their push notification. Only the server (service role) reads it.
create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null unique references public.posts (id) on delete cascade,
  attempts int not null default 0,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index notification_outbox_pending_idx on public.notification_outbox (created_at) where sent_at is null;

create trigger set_updated_at before update on public.posts
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.post_reactions
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.post_comments
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- Publishing: set published_at the first time a post goes live. A post scheduled
-- for a time already past is published straight away.
create function public.posts_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'scheduled' and new.publish_at <= now() then
    new.status := 'published';
  end if;
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  if new.status <> 'published' then
    new.published_at := null;
  end if;
  return new;
end;
$$;
create trigger posts_before_write before insert or update on public.posts
  for each row execute function public.posts_before_write();

-- Queue one push notification when a post is first published (edits don't re-notify).
create function public.posts_queue_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'published' and not new.hidden
     and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    insert into public.notification_outbox (post_id) values (new.id)
    on conflict (post_id) do nothing;
  end if;
  return null;
end;
$$;
create trigger posts_queue_notification after insert or update of status on public.posts
  for each row execute function public.posts_queue_notification();

-- At most 10 photos per post.
create function public.post_media_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.post_media where post_id = new.post_id) >= 10 then
    raise exception 'too_many_photos' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger post_media_limit before insert on public.post_media
  for each row execute function public.post_media_limit();

-- Comments: at most 5 a minute per member (simple spam brake).
create function public.post_comments_rate_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.post_comments
      where profile_id = new.profile_id and created_at > now() - interval '1 minute') >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger post_comments_rate_limit before insert on public.post_comments
  for each row execute function public.post_comments_rate_limit();

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

-- Can the signed-in member edit this post? Author (exco or above) or exco_admin.
create function public.can_edit_post(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.posts p
    where p.id = p_post_id
      and ((p.author_id = auth.uid() and public.has_permission('exco'))
           or public.has_permission('exco_admin'))
  );
$$;

-- Hide or unhide a comment: its writer, the post's author, or exco and above.
create function public.set_comment_hidden(p_comment_id uuid, p_hidden boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.post_comments c
  set hidden = p_hidden
  where c.id = p_comment_id
    and (c.profile_id = auth.uid()
         or public.has_permission('exco')
         or exists (select 1 from public.posts p where p.id = c.post_id and p.author_id = auth.uid()));
  if not found then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
end;
$$;

-- Name and photo of members (for post authors, commenters, org chart). Only
-- public fields; active members only.
create function public.member_cards(p_ids uuid[])
returns table (id uuid, full_name text, photo_path text, avatar_url text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.photo_path, p.avatar_url
  from public.profiles p
  where public.has_permission('viewer') and p.id = any (p_ids);
$$;

-- Save this browser's push subscription for the signed-in member (replacing any
-- earlier owner of the same browser endpoint).
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('viewer') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
  insert into public.push_subscriptions (profile_id, endpoint, p256dh, auth)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth);
end;
$$;

-- Who should get a post's notification (server only): active members who can
-- see the post, except its author.
create function public.push_recipients(p_post_id uuid)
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
         or (p.audience in ('exco', 'program')
             and public.effective_permission_of(s.profile_id) >= 'exco'));
$$;

-- pg_cron, every 5 minutes: publish scheduled posts whose time has come.
create function public.publish_scheduled_posts()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  update public.posts set status = 'published'
  where status = 'scheduled' and publish_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- pg_cron, every minute: if notifications are waiting, ask the website to send
-- them (POST /api/push/dispatch). The site address and shared secret are kept
-- in Supabase Vault under 'site_url' and 'push_dispatch_secret' (D-031).
create extension if not exists pg_net;

create function public.request_push_dispatch()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if not exists (select 1 from public.notification_outbox where sent_at is null and attempts < 5) then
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

-- ---------------------------------------------------------------------------
-- Counts for the feed (security_invoker: only posts the reader may see count)
-- ---------------------------------------------------------------------------
create view public.post_reaction_counts with (security_invoker = true) as
select post_id, type, count(*)::int as count
from public.post_reactions
group by post_id, type;

create view public.post_comment_counts with (security_invoker = true) as
select post_id, count(*)::int as count
from public.post_comments
where not hidden
group by post_id;

-- ---------------------------------------------------------------------------
-- Row-Level Security
-- ---------------------------------------------------------------------------
alter table public.posts enable row level security;
alter table public.post_media enable row level security;
alter table public.post_reactions enable row level security;
alter table public.post_comments enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notification_outbox enable row level security;

-- posts: published + not hidden + audience you belong to. Authors see their own
-- drafts; exco_admin sees everything (moderation). Program audience is exco-only
-- until Phase 4 adds programs.
create policy "posts: read visible" on public.posts
  for select to authenticated
  using (
    author_id = (select auth.uid())
    or (select public.has_permission('exco_admin'))
    or (status = 'published' and not hidden and (
          (audience = 'all' and (select public.has_permission('viewer')))
          or (audience in ('exco', 'program') and (select public.has_permission('exco')))
        ))
  );
create policy "posts: exco write own" on public.posts
  for insert to authenticated
  with check (author_id = (select auth.uid())
              and (select public.has_permission('exco'))
              and audience in ('all', 'exco'));
create policy "posts: author or exco_admin update" on public.posts
  for update to authenticated
  using ((author_id = (select auth.uid()) and (select public.has_permission('exco')))
         or (select public.has_permission('exco_admin')))
  with check (((author_id = (select auth.uid()) and (select public.has_permission('exco')))
               or (select public.has_permission('exco_admin')))
              and audience in ('all', 'exco'));
create policy "posts: author or exco_admin delete" on public.posts
  for delete to authenticated
  using ((author_id = (select auth.uid()) and (select public.has_permission('exco')))
         or (select public.has_permission('exco_admin')));
grant select, insert, delete on public.posts to authenticated;
grant update (body, category, audience, pinned, status, publish_at, hidden) on public.posts to authenticated;

-- post_media: visible with its post; editors add/remove.
create policy "post_media: read with post" on public.post_media
  for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));
create policy "post_media: editors insert" on public.post_media
  for insert to authenticated with check ((select public.can_edit_post(post_id)));
create policy "post_media: editors update" on public.post_media
  for update to authenticated
  using ((select public.can_edit_post(post_id))) with check ((select public.can_edit_post(post_id)));
create policy "post_media: editors delete" on public.post_media
  for delete to authenticated using ((select public.can_edit_post(post_id)));
grant select, insert, delete on public.post_media to authenticated;
grant update (display_order) on public.post_media to authenticated;

-- post_reactions: see reactions on posts you can see; one of your own per post.
-- Viewers (advisors) read only (spec: viewers can't write).
create policy "post_reactions: read with post" on public.post_reactions
  for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));
create policy "post_reactions: members add own" on public.post_reactions
  for insert to authenticated
  with check (profile_id = (select auth.uid())
              and (select public.has_permission('member'))
              and exists (select 1 from public.posts p where p.id = post_id and p.status = 'published'));
create policy "post_reactions: change own" on public.post_reactions
  for update to authenticated
  using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));
create policy "post_reactions: remove own" on public.post_reactions
  for delete to authenticated using (profile_id = (select auth.uid()));
grant select, insert, delete on public.post_reactions to authenticated;
grant update (type) on public.post_reactions to authenticated;

-- post_comments: visible on visible posts; hidden ones only to their writer and exco.
create policy "post_comments: read" on public.post_comments
  for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id)
         and (not hidden or profile_id = (select auth.uid()) or (select public.has_permission('exco'))));
create policy "post_comments: members write own" on public.post_comments
  for insert to authenticated
  with check (profile_id = (select auth.uid())
              and not hidden
              and (select public.has_permission('member'))
              and exists (select 1 from public.posts p where p.id = post_id and p.status = 'published'));
grant select, insert on public.post_comments to authenticated;

-- push_subscriptions: your own only (saving goes through save_push_subscription).
create policy "push_subscriptions: own" on public.push_subscriptions
  for select to authenticated using (profile_id = (select auth.uid()));
create policy "push_subscriptions: delete own" on public.push_subscriptions
  for delete to authenticated using (profile_id = (select auth.uid()));
grant select, delete on public.push_subscriptions to authenticated;

-- notification_outbox: no policies, no grants: server (service role) only.

grant select on public.post_reaction_counts, public.post_comment_counts to authenticated;

grant all on public.posts, public.post_media, public.post_reactions, public.post_comments,
  public.push_subscriptions, public.notification_outbox,
  public.post_reaction_counts, public.post_comment_counts to service_role;

-- Functions for the app (each checks permission); the rest stay internal.
grant execute on function public.can_edit_post(uuid) to authenticated;
grant execute on function public.set_comment_hidden(uuid, boolean) to authenticated;
grant execute on function public.member_cards(uuid[]) to authenticated;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- Storage: post photos (private; served with signed URLs). Readable when you can
-- see the post; written by whoever can edit it. Path: "<post id>/<file>".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-media', 'post-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "post-media: read with post" on storage.objects
  for select to authenticated
  using (bucket_id = 'post-media'
         and exists (select 1 from public.posts p where p.id::text = (storage.foldername(name))[1]));
create policy "post-media: editors upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'post-media'
              and exists (select 1 from public.posts p
                          where p.id::text = (storage.foldername(name))[1]
                            and public.can_edit_post(p.id)));
create policy "post-media: editors delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'post-media'
         and exists (select 1 from public.posts p
                     where p.id::text = (storage.foldername(name))[1]
                       and public.can_edit_post(p.id)));

-- ---------------------------------------------------------------------------
-- Scheduled jobs
-- ---------------------------------------------------------------------------
select cron.schedule('publish-scheduled-posts', '*/5 * * * *', $$select public.publish_scheduled_posts()$$);
select cron.schedule('request-push-dispatch', '* * * * *', $$select public.request_push_dispatch()$$);
