-- Postgres lets PUBLIC (everyone, including signed-out visitors) execute new
-- functions by default. Take that away for every function in public, and for
-- functions created in future migrations. Signed-in users keep exactly the
-- functions granted to `authenticated` explicitly (Phase 1 and Phase 2 grants).
revoke execute on all functions in schema public from public, anon;
alter default privileges for role postgres in schema public revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke execute on functions from anon;
