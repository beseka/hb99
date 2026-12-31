-- Admins use the application's ordinary first-party password or Google session.
-- Keep the allowlist, device registrations and other account flows intact.
create or replace function private.admin_access() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1
    from private.admins a
    join auth.users u on u.id = a.user_id
    join auth.sessions s on s.user_id = u.id
    where u.id = auth.uid() and s.id = (auth.jwt()->>'session_id')::uuid
      and u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
      and (s.not_after is null or s.not_after > now())
      and auth.jwt()->>'client_id' is null
      and auth.jwt()->>'aal' in ('aal1', 'aal2')
      and s.aal in ('aal1', 'aal2')
  ) then return '{"access":"denied"}'::jsonb; end if;

  -- A standalone recovery or email confirmation session cannot open reports.
  if not exists (
    select from jsonb_array_elements(auth.jwt()->'amr') m
    where m->>'method' in ('password','oauth')
  ) then return '{"access":"signin"}'::jsonb; end if;

  -- Older panels use seconds to schedule their next access check.
  return '{"access":"ok","seconds":3600}'::jsonb;
end;
$$;
revoke all on function private.admin_access() from public, anon, authenticated;
