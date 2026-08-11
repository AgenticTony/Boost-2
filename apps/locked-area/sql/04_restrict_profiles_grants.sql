-- ============================================================
-- Boost by FCR - Locked Area: restrict the grants on public.profiles
--
-- Additive migration over 03_rpc_exposure.sql. Run it in the Supabase
-- SQL Editor after 03. Safe to re-run.
-- ============================================================

-- ------------------------------------------------------------
-- What this closes
-- ------------------------------------------------------------
-- Supabase applies default privileges to every new table in `public`,
-- so the moment 01 created `profiles`, `authenticated` held the full
-- set:
--
--   DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE
--
-- 02 revoked UPDATE and re-granted it per column, which is why the
-- approval columns are correctly narrowed. It never touched the rest,
-- and the comment at 01 line 69 - "INSERT is handled by the SECURITY
-- DEFINER trigger, so we don't grant it" - describes an intent that the
-- defaults had already overridden. Not granting a privilege is not the
-- same as it being absent.
--
-- Most of those were held closed by RLS rather than by the grant.
-- INSERT and DELETE have no policy, so they fail closed - correct, but
-- resting on the absence of a policy nobody has added yet.
--
-- TRUNCATE is the one that does not fail closed. TRUNCATE is never
-- subject to row level security, so no policy on this table could
-- refuse it. It is not reachable through PostgREST, which speaks only
-- SELECT/INSERT/UPDATE/DELETE - but that is a property of the client
-- in front of the database, not of the permission itself.

-- ------------------------------------------------------------
-- Start from nothing, grant back what the app demonstrably uses
-- ------------------------------------------------------------
revoke all on public.profiles from authenticated;

-- SELECT stays table-wide: RLS already limits it to your own row unless
-- you are an admin. Read by auth-provider.tsx (own profile) and
-- admin-api.ts (the approvals list).
grant select on public.profiles to authenticated;

-- The only writes the app performs are approve and deny.
grant update (approved, denied) on public.profiles to authenticated;

-- INSERT stays revoked. Signup rows are written by handle_new_user(),
-- which is SECURITY DEFINER and owned by postgres, so it runs with the
-- owner's privileges and is unaffected by anything revoked here.
--
-- anon was already stripped in 02; restated so this file stands alone.
revoke all on public.profiles from anon;

-- ------------------------------------------------------------
-- Verification
-- ------------------------------------------------------------
-- Table-level grants -> `authenticated` should show SELECT only, and
-- `anon` should return no rows at all.
--
--   select grantee, string_agg(privilege_type, ', ' order by privilege_type)
--   from information_schema.table_privileges
--   where table_schema = 'public' and table_name = 'profiles'
--     and grantee in ('authenticated', 'anon')
--   group by grantee;
--
-- Column grants -> SELECT on every column, UPDATE on exactly
-- `approved, denied`.
--
--   select grantee, privilege_type,
--          string_agg(column_name, ', ' order by column_name)
--   from information_schema.column_privileges
--   where table_name = 'profiles' and grantee in ('authenticated', 'anon')
--   group by grantee, privilege_type;
--
-- Then confirm signup still works: the trigger writes to this table, so
-- a new registration must still produce a matching public.profiles row.
