-- 0001: Schemas and shared trigger helpers
-- Separation of concerns:
--   public  : user-facing tables (RLS strictly enabled on every table)
--   api     : PostgREST-exposed RPC functions (security invoker, authenticated only)
--   private : internal helpers, triggers, and service-only views (never exposed via PostgREST)

create schema if not exists api;
create schema if not exists private;

-- Lock down private schema completely from client roles
revoke all on schema private from public;
revoke all on schema private from anon, authenticated;
grant usage on schema private to service_role;

-- Expose api schema only to authenticated users and service_role
revoke all on schema api from public;
revoke all on schema api from anon;
grant usage on schema api to authenticated, service_role;

-- Shared trigger: keep updated_at current on every update
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Shared trigger: validate IANA timezone names (e.g. 'Europe/Istanbul')
create or replace function private.validate_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_timezone_names
    where name = new.timezone
  ) then
    raise exception 'invalid_timezone: %', new.timezone
      using errcode = '22023';
  end if;
  return new;
end;
$$;
