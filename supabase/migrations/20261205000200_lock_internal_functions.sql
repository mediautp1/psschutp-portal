-- Supabase's defaults let signed-in users (`authenticated`) execute every new
-- function in public. That exposed Phase 3's internal functions, including
-- push_recipients (which returns members' push endpoints). Lock them, and make new
-- functions closed by default: each migration must GRANT what the app may call.
revoke execute on function public.push_recipients(uuid) from authenticated;
revoke execute on function public.publish_scheduled_posts() from authenticated;
revoke execute on function public.request_push_dispatch() from authenticated;
revoke execute on function public.posts_before_write() from authenticated;
revoke execute on function public.posts_queue_notification() from authenticated;
revoke execute on function public.post_media_limit() from authenticated;
revoke execute on function public.post_comments_rate_limit() from authenticated;

alter default privileges for role postgres in schema public revoke execute on functions from authenticated;
