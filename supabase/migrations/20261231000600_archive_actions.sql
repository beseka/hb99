-- Atomic archive restore and permanent archive deletion RPCs.
-- Direct REST updates on inactive boards remain blocked for authenticated users
-- while these SECURITY DEFINER RPCs enforce strict ownership and archive state.

create or replace function private.guard_board_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Block direct authenticated REST mutations on archived/deleted boards while
  -- allowing SECURITY DEFINER RPCs (where current_user is the function owner).
  if current_user = 'authenticated' then
    if old.deleted_at is not null then
      if new.deleted_at is null then
        raise exception 'cannot_restore_inactive_board' using errcode = '42501';
      end if;
      if new.archived is distinct from old.archived then
        raise exception 'cannot_change_inactive_board_state' using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_board_mutation() from public, anon, authenticated;

create or replace function api.restore_archive(p_board_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
  v_monday boolean;
  v_exists boolean;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if p_board_id is null then
    raise exception 'archive_not_found' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtext('mandala_board_create'), hashtext(v_uid::text));

  select true into v_exists
  from public.boards
  where id = p_board_id
    and user_id = v_uid
    and archived = true
  for update;

  if not found then
    raise exception 'archive_not_found' using errcode = 'P0002';
  end if;

  select coalesce(week_starts_monday, true)
  into v_monday
  from public.profiles
  where id = v_uid;

  -- Move any currently active board(s) into archives first
  update public.boards
  set
    deleted_at = v_now,
    archived = true,
    archived_week_starts_monday = coalesce(v_monday, true),
    client_updated_at = greatest(client_updated_at, v_now)
  where user_id = v_uid
    and deleted_at is null
    and id <> p_board_id;

  -- Restore the archived board as active
  update public.boards
  set
    deleted_at = null,
    archived = false,
    archived_week_starts_monday = null,
    client_updated_at = greatest(client_updated_at, v_now)
  where id = p_board_id
    and user_id = v_uid;

  return api.get_board(p_board_id);
end;
$$;

create or replace function api.delete_archive(p_board_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_deleted uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if p_board_id is null then
    return jsonb_build_object('deleted', false, 'id', null);
  end if;

  perform pg_advisory_xact_lock(hashtext('mandala_board_create'), hashtext(v_uid::text));

  delete from public.boards
  where id = p_board_id
    and user_id = v_uid
    and archived = true
  returning id into v_deleted;

  return jsonb_build_object('deleted', v_deleted is not null, 'id', p_board_id);
end;
$$;

revoke all on function api.restore_archive(uuid) from public, anon;
revoke all on function api.delete_archive(uuid) from public, anon;
grant execute on function api.restore_archive(uuid) to authenticated;
grant execute on function api.delete_archive(uuid) to authenticated;

notify pgrst, 'reload schema';
