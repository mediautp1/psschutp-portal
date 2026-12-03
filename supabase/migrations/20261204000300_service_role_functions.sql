-- Server-side code using the service role key (admin scripts, future cron hooks)
-- lost EXECUTE on functions when PUBLIC was revoked (20261204000200). Give it back
-- explicitly, now and for future functions. The service role is server-only.
grant execute on all functions in schema public to service_role;
alter default privileges for role postgres in schema public grant execute on functions to service_role;
