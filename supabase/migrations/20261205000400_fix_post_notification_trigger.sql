-- The notification trigger only fired on "UPDATE OF status". A post can also be
-- published by changing publish_at (the before-trigger then sets status), which
-- didn't queue a notification. Fire on every update; the function itself checks
-- that the post has just become published.
drop trigger posts_queue_notification on public.posts;
create trigger posts_queue_notification after insert or update on public.posts
  for each row execute function public.posts_queue_notification();
