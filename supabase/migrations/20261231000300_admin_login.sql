-- Existing private.admins rows authorize access. No new members are added.
-- Preserve MFA for accounts that already completed enrollment.
create or replace function private.admin_access() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  pinned uuid;
  current_factor uuid;
  verified uuid;
  assurance text;
  denied constant jsonb := '{"access":"denied"}'::jsonb;
begin
  select a.factor_id, s.factor_id, s.aal::text into pinned, current_factor, assurance
  from private.admins a
  join auth.users u on u.id = a.user_id
  join auth.sessions s on s.user_id = u.id
  where u.id = auth.uid() and s.id = (auth.jwt()->>'session_id')::uuid
    and u.email_confirmed_at is not null and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= now())
    and (s.not_after is null or s.not_after > now())
    and auth.jwt()->>'client_id' is null
    and auth.jwt()->>'aal' in ('aal1', 'aal2')
    and s.aal in ('aal1', 'aal2');
  if not found then return denied; end if;

  -- Require a normal first-party sign-in, never a password recovery link.
  if not exists (
    select from jsonb_array_elements(auth.jwt()->'amr') m
    where m->>'method' in ('password','oauth')
  ) then return '{"access":"signin"}'::jsonb; end if;

  select f.id into verified from auth.mfa_factors f
    where f.user_id = auth.uid() and f.status = 'verified' and f.factor_type = 'totp'
      and (pinned is null or f.id = pinned)
    order by (f.id = current_factor) desc, f.created_at limit 1;

  if verified is not null then
    if assurance <> 'aal2' or auth.jwt()->>'aal' <> 'aal2' or current_factor is distinct from verified then
      return jsonb_build_object('access','verify','factor',verified);
    end if;
  elsif pinned is not null or exists (
    select from auth.mfa_factors where user_id = auth.uid() and status = 'verified'
  ) then
    return denied;
  end if;

  -- Older versions of the panel use seconds to schedule an access recheck.
  return '{"access":"ok","seconds":3600}'::jsonb;
end;
$$;
revoke all on function private.admin_access() from public, anon, authenticated;
