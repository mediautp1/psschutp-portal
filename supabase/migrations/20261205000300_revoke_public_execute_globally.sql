-- Fix for 20261204000200: a per-schema ALTER DEFAULT PRIVILEGES can't take away
-- Postgres's built-in "PUBLIC may execute every new function" default, so Phase 3
-- functions were still callable by everyone. Change the global default for
-- functions created by postgres, and revoke PUBLIC again from everything that
-- exists. Functions the app may call keep their explicit grants to authenticated.
alter default privileges for role postgres revoke execute on functions from public;
revoke execute on all functions in schema public from public;
