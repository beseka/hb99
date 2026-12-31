-- Backend hardening:
--  1. Preserve archived boards during 30-day deleted-board cleanup.
--  2. Freeze week_starts_monday on archived boards so historical views do not shift.
--  3. Enforce action_logs rules & serialize quota checks via row lock on parent action
--     (prevents concurrent once/count/weekly cap bypass and direct REST bypass).
--  4. Protect archived/deleted boards and their children from direct REST mutation.
--  5. Add per-field LWW timestamps (field_ts) and strict '<' equal-timestamp conflict
--     handling + per-user write serialization to prevent push_changes deadlocks and
--     cross-device lost updates.
--  6. Isolate malformed timestamps/items per element inside api.push_changes.
--  7. Use clock_timestamp() + safe active-transaction watermark so api.pull_changes
--     never permanently misses in-flight committed writes.
--  8. Validate reachable count targets, addedOn <= end_date, empty strings and invalid
--     calendar log dates inside api.create_board; serialize p_replace_existing safely.
--  9. Fix missing authenticated SELECT grant on public.reminder_deliveries (live drift).
-- 10. Harden admin search (Turkish İ/I folding), safe session_id UUID check, and
--     accurate product_days counters on unmark / board_delete.

-- ---------------------------------------------------------------------------
-- 1. Missing live table grant & schema additions
-- ---------------------------------------------------------------------------

grant select on public.reminder_deliveries to authenticated;

alter table public.boards
  add column if not exists archived_week_starts_monday boolean,
  add column if not exists field_ts jsonb not null default '{}'::jsonb;

alter table public.branches
  add column if not exists field_ts jsonb not null default '{}'::jsonb;

alter table public.actions
  add column if not exists field_ts jsonb not null default '{}'::jsonb;

alter table public.profiles
  add column if not exists field_ts jsonb not null default '{}'::jsonb;

alter table public.reminder_settings
  add column if not exists field_ts jsonb not null default '{}'::jsonb;

-- Backfill archived_week_starts_monday for any already-archived boards
update public.boards b
set archived_week_starts_monday = coalesce(p.week_starts_monday, true)
from public.profiles p
where p.id = b.user_id
  and b.archived
  and b.archived_week_starts_monday is null;

-- ---------------------------------------------------------------------------
-- 2. Clock-based updated_at & safe incremental sync watermark
-- ---------------------------------------------------------------------------

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

create or replace function private.sync_watermark()
returns timestamptz
language sql
volatile
security definer
set search_path = ''
as $$
  select least(
    clock_timestamp(),
    coalesce(
      (
        select min(xact_start) - interval '1 millisecond'
        from pg_catalog.pg_stat_activity
        where datname = current_database()
          and pid <> pg_backend_pid()
          and backend_type = 'client backend'
          and state in ('active', 'idle in transaction', 'idle in transaction (aborted)')
          and xact_start is not null
      ),
      clock_timestamp()
    )
  );
$$;
revoke all on function private.sync_watermark() from public, anon, authenticated;
grant execute on function private.sync_watermark() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Preserve archived boards during daily 30-day cleanup
-- ---------------------------------------------------------------------------

create or replace function private.cleanup_deleted_boards()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.boards
  where deleted_at is not null
    and not archived
    and deleted_at < now() - interval '30 days';
end;
$$;
revoke all on function private.cleanup_deleted_boards() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Guard direct REST writes & serialize action_logs quota enforcement
-- ---------------------------------------------------------------------------

create or replace function private.guard_board_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('role', true) = 'authenticated' then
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

drop trigger if exists boards_guard_mutation on public.boards;
create trigger boards_guard_mutation
  before update on public.boards
  for each row
  execute function private.guard_board_mutation();

create or replace function private.guard_active_board_child()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('role', true) = 'authenticated' then
    if not exists (
      select 1 from public.boards b
      where b.id = new.board_id
        and b.user_id = new.user_id
        and b.deleted_at is null
    ) then
      raise exception 'board_not_active' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_active_board_child() from public, anon, authenticated;

drop trigger if exists branches_guard_active_board on public.branches;
create trigger branches_guard_active_board
  before insert or update on public.branches
  for each row
  execute function private.guard_active_board_child();

drop trigger if exists actions_guard_active_board on public.actions;
create trigger actions_guard_active_board
  before insert or update on public.actions
  for each row
  execute function private.guard_active_board_child();

-- Enforce action_logs domain rules atomically by locking parent action FOR UPDATE.
-- Runs on both api.set_log and direct PostgREST inserts/updates.
create or replace function private.enforce_action_log_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_tz text;
  v_server_today date;
  v_today date;
  v_cfg_today text;
begin
  -- Allow historical log import inside api.create_board
  if current_setting('mandala.importing_board', true) = 'on' then
    return new;
  end if;

  if current_setting('role', true) <> 'authenticated' then
    return new;
  end if;

  -- Serialize concurrent marks for the same action across sessions
  perform 1
  from public.actions a
  join public.boards b on b.id = a.board_id
  where a.id = new.action_id
    and a.user_id = new.user_id
    and b.deleted_at is null
  for update of a;

  if not found then
    raise exception 'action_not_found' using errcode = 'P0002';
  end if;

  select timezone into v_tz from public.profiles where id = new.user_id;
  v_server_today := (now() at time zone coalesce(v_tz, 'Europe/Istanbul'))::date;
  v_cfg_today := nullif(current_setting('mandala.effective_today', true), '');
  if v_cfg_today is not null then
    -- Allow <= server_today + 1 day (timezone travel) while blocking far-future spoofing
    v_today := least(v_cfg_today::date, v_server_today + 1);
  else
    v_today := v_server_today;
  end if;

  if new.done then
    if not private.can_mark(new.action_id, new.log_date, v_today) then
      raise exception 'cannot_mark' using errcode = 'P0001';
    end if;
  else
    -- Prevent inserting brand-new done=false tombstones for future dates
    if tg_op = 'INSERT' and new.log_date > v_today then
      raise exception 'cannot_mark' using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;
revoke all on function private.enforce_action_log_rules() from public, anon, authenticated;

drop trigger if exists action_logs_enforce_rules on public.action_logs;
create trigger action_logs_enforce_rules
  before insert or update on public.action_logs
  for each row
  execute function private.enforce_action_log_rules();

-- ---------------------------------------------------------------------------
-- 5. api.get_board: preserve archived week_starts_monday
-- ---------------------------------------------------------------------------

create or replace function api.get_board(p_board_id uuid default null)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_board public.boards%rowtype;
  v_branches jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if p_board_id is not null then
    select *
    into v_board
    from public.boards
    where id = p_board_id
      and user_id = v_uid
      and (deleted_at is null or archived);
  else
    select *
    into v_board
    from public.boards
    where user_id = v_uid
      and deleted_at is null
    order by updated_at desc
    limit 1;
  end if;

  if not found then
    return null;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', br.id,
        'position', br.position,
        'name', br.name,
        'note', br.note,
        'logs', '[]'::jsonb,
        'client_updated_at', br.client_updated_at,
        'actions', (
          select coalesce(
            jsonb_agg(
              jsonb_build_object(
                'id', a.id,
                'position', a.position,
                'name', a.name,
                'note', a.note,
                'mode', a.mode,
                'repeats', a.repeats,
                'weekdays', to_jsonb(a.weekdays),
                'addedOn', a.added_on,
                'client_updated_at', a.client_updated_at,
                'logs', (
                  select coalesce(
                    jsonb_agg(to_char(l.log_date, 'YYYY-MM-DD') order by l.log_date),
                    '[]'::jsonb
                  )
                  from public.action_logs l
                  where l.action_id = a.id
                    and l.done = true
                )
              )
              order by a.position
            ),
            '[]'::jsonb
          )
          from public.actions a
          where a.branch_id = br.id
        )
      )
      order by br.position
    ),
    '[]'::jsonb
  )
  into v_branches
  from public.branches br
  where br.board_id = v_board.id;

  return jsonb_build_object(
    'id', v_board.id,
    'name', v_board.name,
    'start', v_board.start_date,
    'end', v_board.end_date,
    'monday', coalesce(
      case when v_board.archived then v_board.archived_week_starts_monday end,
      (select week_starts_monday from public.profiles where id = v_uid),
      true
    ),
    'note', v_board.note,
    'logs', '[]'::jsonb,
    'color', v_board.color,
    'icon', v_board.icon,
    'template_index', v_board.template_index,
    'client_updated_at', v_board.client_updated_at,
    'updated_at', v_board.updated_at,
    'branches', v_branches
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. api.create_board: serialize replacement, validate unreachable count & dates
-- ---------------------------------------------------------------------------

create or replace function api.create_board(
  p_payload jsonb,
  p_replace_existing boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
  v_board_id uuid;
  v_board_ts timestamptz;
  v_tz text;
  v_monday boolean;
  v_today date;
  v_b integer;
  v_a integer;
  v_br_json jsonb;
  v_br_id uuid;
  v_act_json jsonb;
  v_act_id uuid;
  v_act_name text;
  v_mode public.plan_mode;
  v_start_date date;
  v_end_date date;
  v_added_on date;
  v_weekdays smallint[];
  v_repeats integer;
  v_span integer;
  v_log_text text;
  v_log_date date;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  -- Serialize concurrent board creations & replacements per user
  perform pg_advisory_xact_lock(hashtext('mandala_board_create'), hashtext(v_uid::text));

  select timezone, week_starts_monday
  into v_tz, v_monday
  from public.profiles
  where id = v_uid;

  v_tz := coalesce(v_tz, 'Europe/Istanbul');
  v_monday := coalesce(v_monday, true);
  v_today := (v_now at time zone v_tz)::date;

  v_board_id := coalesce(nullif(p_payload ->> 'id', '')::uuid, gen_random_uuid());
  v_board_ts := coalesce(nullif(p_payload ->> 'client_updated_at', '')::timestamptz, v_now);

  if p_replace_existing then
    update public.boards
    set
      deleted_at = v_now,
      archived = true,
      archived_week_starts_monday = v_monday,
      client_updated_at = greatest(client_updated_at, v_board_ts)
    where user_id = v_uid
      and deleted_at is null
      and id <> v_board_id;
  end if;

  v_start_date := coalesce(nullif(p_payload ->> 'start', '')::date, v_today);
  v_end_date := coalesce(
    nullif(p_payload ->> 'end', '')::date,
    (v_start_date + interval '1 year' - interval '1 day')::date
  );

  insert into public.boards (
    id, user_id, name, note, color, icon, template_index, start_date, end_date, client_updated_at
  )
  values (
    v_board_id,
    v_uid,
    left(trim(coalesce(p_payload ->> 'name', '')), 120),
    left(coalesce(p_payload ->> 'note', ''), 2000),
    coalesce(nullif(p_payload ->> 'color', '')::smallint, 0),
    coalesce(nullif(p_payload ->> 'icon', '')::smallint, 0),
    nullif(p_payload ->> 'template_index', '')::smallint,
    v_start_date,
    v_end_date,
    v_board_ts
  );

  perform set_config('mandala.importing_board', 'on', true);

  for v_b in 0..7 loop
    v_br_json := coalesce(p_payload -> 'branches' -> v_b, '{}'::jsonb);
    v_br_id := coalesce(nullif(v_br_json ->> 'id', '')::uuid, gen_random_uuid());

    insert into public.branches (
      id, user_id, board_id, position, name, note, client_updated_at
    )
    values (
      v_br_id,
      v_uid,
      v_board_id,
      v_b,
      left(trim(coalesce(v_br_json ->> 'name', '')), 120),
      left(coalesce(v_br_json ->> 'note', ''), 2000),
      coalesce(nullif(v_br_json ->> 'client_updated_at', '')::timestamptz, v_board_ts)
    );

    for v_a in 0..7 loop
      v_act_json := coalesce(v_br_json -> 'actions' -> v_a, '{}'::jsonb);
      v_act_id := coalesce(nullif(v_act_json ->> 'id', '')::uuid, gen_random_uuid());
      v_act_name := left(trim(coalesce(v_act_json ->> 'name', '')), 120);
      v_mode := coalesce(nullif(v_act_json ->> 'mode', '')::public.plan_mode, 'once');
      v_repeats := coalesce(nullif(v_act_json ->> 'repeats', '')::integer, 1);
      v_added_on := nullif(v_act_json ->> 'addedOn', '')::date;

      if v_act_name <> '' then
        if v_added_on is not null and v_added_on > v_end_date then
          raise exception 'invalid_added_on' using errcode = '22023';
        end if;
        if v_mode = 'count' then
          v_span := (v_end_date - greatest(v_start_date, coalesce(v_added_on, v_start_date)) + 1);
          if v_repeats > v_span then
            raise exception 'unreachable_target: repeats % exceeds available % day(s)', v_repeats, v_span
              using errcode = '22023';
          end if;
        end if;
      end if;

      select coalesce(array_agg(distinct (elem::smallint) order by (elem::smallint)), '{}'::smallint[])
      into v_weekdays
      from jsonb_array_elements_text(coalesce(v_act_json -> 'weekdays', '[]'::jsonb)) as elem;

      if v_mode <> 'weekdays' then v_weekdays := '{}'::smallint[]; end if;

      insert into public.actions (
        id, user_id, board_id, branch_id, position,
        name, note, mode, repeats, weekdays, added_on,
        client_updated_at
      )
      values (
        v_act_id,
        v_uid,
        v_board_id,
        v_br_id,
        v_a,
        v_act_name,
        left(coalesce(v_act_json ->> 'note', ''), 2000),
        v_mode,
        v_repeats,
        v_weekdays,
        v_added_on,
        coalesce(nullif(v_act_json ->> 'client_updated_at', '')::timestamptz, v_board_ts)
      );

      if jsonb_typeof(v_act_json -> 'logs') = 'array' then
        for v_log_text in
          select jsonb_array_elements_text(v_act_json -> 'logs')
        loop
          if v_log_text ~ '^\d{4}-\d{2}-\d{2}$' then
            begin
              v_log_date := v_log_text::date;
              insert into public.action_logs (action_id, log_date, user_id, done, client_updated_at)
              values (v_act_id, v_log_date, v_uid, true, v_board_ts)
              on conflict (action_id, log_date) do nothing;
            exception when datetime_field_overflow or invalid_datetime_format then
              -- Skip impossible calendar dates (e.g. 2024-02-30) cleanly
              continue;
            end;
          end if;
        end loop;
      end if;
    end loop;
  end loop;

  perform set_config('mandala.importing_board', 'off', true);
  return api.get_board(v_board_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. api.set_log: atomic quota enforcement via trigger + clamped p_today
-- ---------------------------------------------------------------------------

create or replace function api.set_log(
  p_action_id uuid,
  p_day date,
  p_done boolean,
  p_client_updated_at timestamptz default now(),
  p_today date default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tz text;
  v_server_today date;
  v_today date;
  v_ts timestamptz := coalesce(p_client_updated_at, clock_timestamp());
  v_applied boolean := false;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if p_action_id is null or p_day is null or p_done is null then
    return jsonb_build_object('status', 'rejected', 'reason', 'invalid_arguments');
  end if;

  if not exists (
    select 1
    from public.actions a
    join public.boards b on b.id = a.board_id
    where a.id = p_action_id
      and a.user_id = v_uid
      and b.deleted_at is null
  ) then
    return jsonb_build_object('status', 'rejected', 'reason', 'action_not_found');
  end if;

  select timezone into v_tz from public.profiles where id = v_uid;
  v_server_today := (now() at time zone coalesce(v_tz, 'Europe/Istanbul'))::date;
  v_today := case
    when p_today is not null then least(p_today, v_server_today + 1)
    else v_server_today
  end;

  perform set_config('mandala.effective_today', v_today::text, true);

  -- Fast pre-check before write; trigger re-verifies atomically under row lock.
  if p_done then
    if not private.can_mark(p_action_id, p_day, v_today) then
      return jsonb_build_object('status', 'rejected', 'reason', 'cannot_mark');
    end if;
  else
    if p_day > v_today and not exists (
      select 1 from public.action_logs where action_id = p_action_id and log_date = p_day
    ) then
      return jsonb_build_object('status', 'rejected', 'reason', 'cannot_mark');
    end if;
  end if;

  begin
    insert into public.action_logs (action_id, log_date, user_id, done, client_updated_at)
    values (p_action_id, p_day, v_uid, p_done, v_ts)
    on conflict (action_id, log_date) do update
    set
      done = excluded.done,
      client_updated_at = excluded.client_updated_at
    where public.action_logs.client_updated_at < excluded.client_updated_at
       or (public.action_logs.client_updated_at = excluded.client_updated_at and public.action_logs.done = excluded.done)
    returning true into v_applied;
  exception
    when sqlstate 'P0001' then
      return jsonb_build_object('status', 'rejected', 'reason', 'cannot_mark');
    when sqlstate 'P0002' then
      return jsonb_build_object('status', 'rejected', 'reason', 'action_not_found');
  end;

  if coalesce(v_applied, false) then
    return jsonb_build_object('status', 'applied');
  else
    return jsonb_build_object('status', 'stale');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. api.push_changes: isolated error handling, per-field LWW, strict '<'
--    conflict detection, and deadlock-free per-user serialization
-- ---------------------------------------------------------------------------

create or replace function private.field_can_apply(
  p_field_ts jsonb,
  p_row_ts timestamptz,
  p_key text,
  p_new_ts timestamptz
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce((p_field_ts ->> p_key)::timestamptz, '-infinity'::timestamptz) < p_new_ts
     and (p_field_ts ? p_key or p_row_ts < p_new_ts);
$$;
revoke all on function private.field_can_apply(jsonb, timestamptz, text, timestamptz) from public;
grant execute on function private.field_can_apply(jsonb, timestamptz, text, timestamptz) to authenticated, service_role;

create or replace function api.push_changes(p_changes jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
  v_item jsonb;
  v_data jsonb;
  v_entity text;
  v_change_id text;
  v_ts timestamptz;
  v_id uuid;
  v_rows integer;
  v_res jsonb;
  v_results jsonb := '[]'::jsonb;
  v_weekdays smallint[];
  v_applied_any boolean;
  v_cur_profile public.profiles%rowtype;
  v_cur_rem public.reminder_settings%rowtype;
  v_cur_board public.boards%rowtype;
  v_cur_branch public.branches%rowtype;
  v_cur_action public.actions%rowtype;
  v_ft jsonb;
  v_next_mode public.plan_mode;
  v_next_weekdays smallint[];
  v_next_monday boolean;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if jsonb_typeof(coalesce(p_changes, '[]'::jsonb)) <> 'array' then
    raise exception 'changes_must_be_array' using errcode = '22023';
  end if;

  -- Serialize concurrent batch writes per user to eliminate cross-order deadlocks
  perform pg_advisory_xact_lock(hashtext('mandala_user_push'), hashtext(v_uid::text));

  for v_item in
    select jsonb_array_elements(coalesce(p_changes, '[]'::jsonb))
  loop
    v_change_id := '';
    begin
      if jsonb_typeof(v_item) <> 'object' then
        v_res := jsonb_build_object('change_id', '', 'status', 'rejected', 'reason', 'unknown_entity');
        v_results := v_results || jsonb_build_array(v_res);
        continue;
      end if;

      v_entity := v_item ->> 'entity';
      v_change_id := coalesce(v_item ->> 'change_id', '');
      v_data := coalesce(v_item -> 'data', '{}'::jsonb);
      if jsonb_typeof(v_data) <> 'object' then
        raise exception 'invalid_data' using errcode = '22023';
      end if;
      v_ts := coalesce(nullif(v_item ->> 'client_updated_at', '')::timestamptz, clock_timestamp());

      if v_entity = 'profile' then
        select * into v_cur_profile from public.profiles where id = v_uid for update;
        if not found then
          v_res := jsonb_build_object('change_id', v_change_id, 'status', 'stale');
        else
          v_ft := coalesce(v_cur_profile.field_ts, '{}'::jsonb);
          v_applied_any := false;

          if v_data ? 'display_name' and private.field_can_apply(v_ft, v_cur_profile.client_updated_at, 'display_name', v_ts) then
            v_cur_profile.display_name := left(trim(coalesce(v_data ->> 'display_name', '')), 120);
            v_ft := jsonb_set(v_ft, '{display_name}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'avatar_path' and private.field_can_apply(v_ft, v_cur_profile.client_updated_at, 'avatar_path', v_ts) then
            v_cur_profile.avatar_path := left(coalesce(v_data ->> 'avatar_path', ''), 500);
            v_ft := jsonb_set(v_ft, '{avatar_path}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'week_starts_monday' and private.field_can_apply(v_ft, v_cur_profile.client_updated_at, 'week_starts_monday', v_ts) then
            v_cur_profile.week_starts_monday := (v_data ->> 'week_starts_monday')::boolean;
            v_ft := jsonb_set(v_ft, '{week_starts_monday}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'motion' and private.field_can_apply(v_ft, v_cur_profile.client_updated_at, 'motion', v_ts) then
            v_cur_profile.motion := (v_data ->> 'motion')::boolean;
            v_ft := jsonb_set(v_ft, '{motion}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'appearance' and private.field_can_apply(v_ft, v_cur_profile.client_updated_at, 'appearance', v_ts) then
            v_cur_profile.appearance := (v_data ->> 'appearance')::public.appearance;
            v_ft := jsonb_set(v_ft, '{appearance}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'timezone' and private.field_can_apply(v_ft, v_cur_profile.client_updated_at, 'timezone', v_ts) then
            v_cur_profile.timezone := v_data ->> 'timezone';
            v_ft := jsonb_set(v_ft, '{timezone}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;

          if v_applied_any then
            update public.profiles
            set
              display_name = v_cur_profile.display_name,
              avatar_path = v_cur_profile.avatar_path,
              week_starts_monday = v_cur_profile.week_starts_monday,
              motion = v_cur_profile.motion,
              appearance = v_cur_profile.appearance,
              timezone = v_cur_profile.timezone,
              field_ts = v_ft,
              client_updated_at = greatest(client_updated_at, v_ts)
            where id = v_uid;
          end if;
          v_res := jsonb_build_object('change_id', v_change_id, 'status', case when v_applied_any then 'applied' else 'stale' end);
        end if;

      elsif v_entity = 'reminder_settings' then
        select * into v_cur_rem from public.reminder_settings where user_id = v_uid for update;
        if not found then
          v_res := jsonb_build_object('change_id', v_change_id, 'status', 'stale');
        else
          v_ft := coalesce(v_cur_rem.field_ts, '{}'::jsonb);
          v_applied_any := false;

          if v_data ? 'daily_enabled' and private.field_can_apply(v_ft, v_cur_rem.client_updated_at, 'daily_enabled', v_ts) then
            v_cur_rem.daily_enabled := (v_data ->> 'daily_enabled')::boolean;
            v_ft := jsonb_set(v_ft, '{daily_enabled}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'daily_time' and private.field_can_apply(v_ft, v_cur_rem.client_updated_at, 'daily_time', v_ts) then
            v_cur_rem.daily_time := (v_data ->> 'daily_time')::time;
            v_ft := jsonb_set(v_ft, '{daily_time}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'weekly_summary' and private.field_can_apply(v_ft, v_cur_rem.client_updated_at, 'weekly_summary', v_ts) then
            v_cur_rem.weekly_summary := (v_data ->> 'weekly_summary')::boolean;
            v_ft := jsonb_set(v_ft, '{weekly_summary}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;

          if v_applied_any then
            update public.reminder_settings
            set
              daily_enabled = v_cur_rem.daily_enabled,
              daily_time = v_cur_rem.daily_time,
              weekly_summary = v_cur_rem.weekly_summary,
              field_ts = v_ft,
              client_updated_at = greatest(client_updated_at, v_ts)
            where user_id = v_uid;
          end if;
          v_res := jsonb_build_object('change_id', v_change_id, 'status', case when v_applied_any then 'applied' else 'stale' end);
        end if;

      elsif v_entity = 'board' then
        v_id := (v_item ->> 'id')::uuid;
        select * into v_cur_board
        from public.boards
        where id = v_id and user_id = v_uid and deleted_at is null
        for update;
        if not found then
          v_res := jsonb_build_object('change_id', v_change_id, 'status', 'stale');
        else
          v_ft := coalesce(v_cur_board.field_ts, '{}'::jsonb);
          v_applied_any := false;

          if v_data ? 'name' and private.field_can_apply(v_ft, v_cur_board.client_updated_at, 'name', v_ts) then
            v_cur_board.name := left(trim(coalesce(v_data ->> 'name', '')), 120);
            v_ft := jsonb_set(v_ft, '{name}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'note' and private.field_can_apply(v_ft, v_cur_board.client_updated_at, 'note', v_ts) then
            v_cur_board.note := left(coalesce(v_data ->> 'note', ''), 2000);
            v_ft := jsonb_set(v_ft, '{note}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'color' and private.field_can_apply(v_ft, v_cur_board.client_updated_at, 'color', v_ts) then
            v_cur_board.color := (v_data ->> 'color')::smallint;
            v_ft := jsonb_set(v_ft, '{color}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'icon' and private.field_can_apply(v_ft, v_cur_board.client_updated_at, 'icon', v_ts) then
            v_cur_board.icon := (v_data ->> 'icon')::smallint;
            v_ft := jsonb_set(v_ft, '{icon}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'start' and private.field_can_apply(v_ft, v_cur_board.client_updated_at, 'start', v_ts) then
            v_cur_board.start_date := (v_data ->> 'start')::date;
            v_ft := jsonb_set(v_ft, '{start}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'end' and private.field_can_apply(v_ft, v_cur_board.client_updated_at, 'end', v_ts) then
            v_cur_board.end_date := (v_data ->> 'end')::date;
            v_ft := jsonb_set(v_ft, '{end}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;

          if v_applied_any then
            update public.boards
            set
              name = v_cur_board.name,
              note = v_cur_board.note,
              color = v_cur_board.color,
              icon = v_cur_board.icon,
              start_date = v_cur_board.start_date,
              end_date = v_cur_board.end_date,
              field_ts = v_ft,
              client_updated_at = greatest(client_updated_at, v_ts)
            where id = v_id and user_id = v_uid;
          end if;
          v_res := jsonb_build_object('change_id', v_change_id, 'status', case when v_applied_any then 'applied' else 'stale' end);
        end if;

      elsif v_entity in ('board_delete', 'board_archive') then
        v_id := (v_item ->> 'id')::uuid;
        select week_starts_monday into v_next_monday from public.profiles where id = v_uid;
        update public.boards
        set
          archived = (v_entity = 'board_archive'),
          archived_week_starts_monday = case
            when v_entity = 'board_archive' then coalesce(v_next_monday, true)
            else archived_week_starts_monday
          end,
          deleted_at = clock_timestamp(),
          client_updated_at = greatest(client_updated_at, v_ts)
        where id = v_id
          and user_id = v_uid
          and deleted_at is null
          and client_updated_at <= v_ts;
        get diagnostics v_rows = row_count;
        v_res := jsonb_build_object('change_id', v_change_id, 'status', case when v_rows > 0 then 'applied' else 'stale' end);

      elsif v_entity = 'branch' then
        v_id := (v_item ->> 'id')::uuid;
        select br.* into v_cur_branch
        from public.branches br
        join public.boards b on b.id = br.board_id
        where br.id = v_id and br.user_id = v_uid and b.deleted_at is null
        for update of br;
        if not found then
          v_res := jsonb_build_object('change_id', v_change_id, 'status', 'stale');
        else
          v_ft := coalesce(v_cur_branch.field_ts, '{}'::jsonb);
          v_applied_any := false;

          if v_data ? 'name' and private.field_can_apply(v_ft, v_cur_branch.client_updated_at, 'name', v_ts) then
            v_cur_branch.name := left(trim(coalesce(v_data ->> 'name', '')), 120);
            v_ft := jsonb_set(v_ft, '{name}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'note' and private.field_can_apply(v_ft, v_cur_branch.client_updated_at, 'note', v_ts) then
            v_cur_branch.note := left(coalesce(v_data ->> 'note', ''), 2000);
            v_ft := jsonb_set(v_ft, '{note}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;

          if v_applied_any then
            update public.branches
            set
              name = v_cur_branch.name,
              note = v_cur_branch.note,
              field_ts = v_ft,
              client_updated_at = greatest(client_updated_at, v_ts)
            where id = v_id and user_id = v_uid;
          end if;
          v_res := jsonb_build_object('change_id', v_change_id, 'status', case when v_applied_any then 'applied' else 'stale' end);
        end if;

      elsif v_entity = 'action' then
        v_id := (v_item ->> 'id')::uuid;
        select a.* into v_cur_action
        from public.actions a
        join public.boards b on b.id = a.board_id
        where a.id = v_id and a.user_id = v_uid and b.deleted_at is null
        for update of a;
        if not found then
          v_res := jsonb_build_object('change_id', v_change_id, 'status', 'stale');
        else
          v_ft := coalesce(v_cur_action.field_ts, '{}'::jsonb);
          v_applied_any := false;

          if v_data ? 'name' and private.field_can_apply(v_ft, v_cur_action.client_updated_at, 'name', v_ts) then
            v_cur_action.name := left(trim(coalesce(v_data ->> 'name', '')), 120);
            v_ft := jsonb_set(v_ft, '{name}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'note' and private.field_can_apply(v_ft, v_cur_action.client_updated_at, 'note', v_ts) then
            v_cur_action.note := left(coalesce(v_data ->> 'note', ''), 2000);
            v_ft := jsonb_set(v_ft, '{note}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;

          -- Plan fields (mode, repeats, weekdays) evolve together consistently
          v_next_mode := v_cur_action.mode;
          v_next_weekdays := v_cur_action.weekdays;
          if v_data ? 'mode' and private.field_can_apply(v_ft, v_cur_action.client_updated_at, 'mode', v_ts) then
            v_next_mode := (v_data ->> 'mode')::public.plan_mode;
            v_ft := jsonb_set(v_ft, '{mode}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'repeats' and private.field_can_apply(v_ft, v_cur_action.client_updated_at, 'repeats', v_ts) then
            v_cur_action.repeats := (v_data ->> 'repeats')::integer;
            v_ft := jsonb_set(v_ft, '{repeats}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_data ? 'weekdays' and private.field_can_apply(v_ft, v_cur_action.client_updated_at, 'weekdays', v_ts) then
            select coalesce(array_agg(distinct (elem::smallint) order by (elem::smallint)), '{}'::smallint[])
            into v_weekdays
            from jsonb_array_elements_text(coalesce(v_data -> 'weekdays', '[]'::jsonb)) as elem;
            v_next_weekdays := v_weekdays;
            v_ft := jsonb_set(v_ft, '{weekdays}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;
          if v_next_mode <> 'weekdays' then
            v_next_weekdays := '{}'::smallint[];
          end if;
          if v_data ? 'addedOn' and private.field_can_apply(v_ft, v_cur_action.client_updated_at, 'addedOn', v_ts) then
            v_cur_action.added_on := nullif(v_data ->> 'addedOn', '')::date;
            v_ft := jsonb_set(v_ft, '{addedOn}', to_jsonb(v_ts));
            v_applied_any := true;
          end if;

          if v_applied_any then
            update public.actions
            set
              name = v_cur_action.name,
              note = v_cur_action.note,
              mode = v_next_mode,
              repeats = v_cur_action.repeats,
              weekdays = v_next_weekdays,
              added_on = v_cur_action.added_on,
              field_ts = v_ft,
              client_updated_at = greatest(client_updated_at, v_ts)
            where id = v_id and user_id = v_uid;
          end if;
          v_res := jsonb_build_object('change_id', v_change_id, 'status', case when v_applied_any then 'applied' else 'stale' end);
        end if;

      elsif v_entity = 'log' then
        v_res := api.set_log(
          (v_data ->> 'action_id')::uuid,
          (v_data ->> 'log_date')::date,
          (v_data ->> 'done')::boolean,
          v_ts,
          nullif(v_data ->> 'today', '')::date
        );
        v_res := v_res || jsonb_build_object('change_id', v_change_id);

      else
        v_res := jsonb_build_object('change_id', v_change_id, 'status', 'rejected', 'reason', 'unknown_entity');
      end if;

    exception when others then
      v_res := jsonb_build_object(
        'change_id', coalesce(v_change_id, ''),
        'status', 'rejected',
        'reason', sqlerrm
      );
    end;

    v_results := v_results || jsonb_build_array(v_res);
  end loop;

  return jsonb_build_object(
    'server_time', clock_timestamp(),
    'results', v_results
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. api.pull_changes: use safe watermark so in-flight commits are never skipped
-- ---------------------------------------------------------------------------

create or replace function api.pull_changes(p_since timestamptz default null)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_watermark timestamptz := private.sync_watermark();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'server_time', v_watermark,
    'profile', (
      select to_jsonb(p) - 'field_ts'
      from public.profiles p
      where p.id = v_uid
        and (p_since is null or p.updated_at > p_since)
    ),
    'reminder_settings', (
      select to_jsonb(r) - 'field_ts'
      from public.reminder_settings r
      where r.user_id = v_uid
        and (p_since is null or r.updated_at > p_since)
    ),
    'boards', (
      select coalesce(jsonb_agg(to_jsonb(b) - 'field_ts' order by b.created_at), '[]'::jsonb)
      from public.boards b
      where b.user_id = v_uid
        and (p_since is null or b.updated_at > p_since)
    ),
    'branches', (
      select coalesce(jsonb_agg(to_jsonb(br) - 'field_ts' order by br.board_id, br.position), '[]'::jsonb)
      from public.branches br
      where br.user_id = v_uid
        and (p_since is null or br.updated_at > p_since)
    ),
    'actions', (
      select coalesce(jsonb_agg(to_jsonb(a) - 'field_ts' order by a.branch_id, a.position), '[]'::jsonb)
      from public.actions a
      where a.user_id = v_uid
        and (p_since is null or a.updated_at > p_since)
    ),
    'action_logs', (
      select coalesce(jsonb_agg(to_jsonb(l) order by l.action_id, l.log_date), '[]'::jsonb)
      from public.action_logs l
      where l.user_id = v_uid
        and (p_since is null or l.updated_at > p_since)
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 10. Admin Turkish İ/I search, safe session_id cast, accurate product_activity
-- ---------------------------------------------------------------------------

create or replace function private.tr_lower(s text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(replace(replace(coalesce(s, ''), 'İ', 'i'), 'I', 'i'));
$$;
revoke all on function private.tr_lower(text) from public, anon, authenticated;

create or replace function private.account_report(term text, page_number integer)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with matches as (
    select u.id, p.display_name as name, u.email, u.created_at as registered,
      u.last_sign_in_at as login, u.email_confirmed_at is not null as confirmed
    from auth.users u left join public.profiles p on p.id = u.id
    where u.deleted_at is null
      and (
        term = ''
        or strpos(private.tr_lower(p.display_name), private.tr_lower(term)) > 0
        or strpos(private.tr_lower(u.email), private.tr_lower(term)) > 0
      )
  ), rows as (
    select * from matches order by registered desc, id limit 20 offset page_number * 20
  )
  select jsonb_build_object(
    'count', (select count(*) from matches),
    'rows', coalesce((select jsonb_agg(to_jsonb(r) - 'id' order by registered desc, id) from rows r), '[]'::jsonb)
  )
$$;
revoke all on function private.account_report(text, integer) from public, anon, authenticated;

create or replace function private.admin_access()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_sid_text text := auth.jwt() ->> 'session_id';
  v_sid uuid;
begin
  if v_sid_text is null or v_sid_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return '{"access":"denied"}'::jsonb;
  end if;
  v_sid := v_sid_text::uuid;

  if not exists (
    select 1
    from private.admins a
    join auth.users u on u.id = a.user_id
    join auth.sessions s on s.user_id = u.id
    where u.id = auth.uid() and s.id = v_sid
      and u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
      and (s.not_after is null or s.not_after > now())
      and auth.jwt()->>'client_id' is null
      and auth.jwt()->>'aal' in ('aal1', 'aal2')
      and s.aal in ('aal1', 'aal2')
  ) then
    return '{"access":"denied"}'::jsonb;
  end if;

  if not exists (
    select from jsonb_array_elements(auth.jwt()->'amr') m
    where m->>'method' in ('password','oauth')
  ) then
    return '{"access":"signin"}'::jsonb;
  end if;

  return '{"access":"ok","seconds":3600}'::jsonb;
end;
$$;
revoke all on function private.admin_access() from public, anon, authenticated;

create or replace function private.product_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  added integer := 0;
  delta integer := 0;
begin
  if tg_table_name = 'boards' then
    if tg_op = 'INSERT' then
      added := 1;
    elsif tg_op = 'UPDATE' then
      -- Deleting a board should not create an active usage day
      if old.deleted_at is null and new.deleted_at is not null and not new.archived then
        return new;
      end if;
    end if;
  elsif tg_table_name = 'action_logs' then
    if tg_op = 'INSERT' then
      if new.done then
        delta := 1;
      end if;
    elsif tg_op = 'UPDATE' then
      if new.done and not old.done then
        delta := 1;
      elsif old.done and not new.done then
        delta := -1;
      end if;
    end if;
  end if;

  insert into private.product_days as d(day, user_id, boards, completions)
    values ((now() at time zone 'Europe/Istanbul')::date, new.user_id, added, greatest(0, delta))
    on conflict (day, user_id) do update
      set
        boards = d.boards + excluded.boards,
        completions = greatest(0, d.completions + delta)
      where excluded.boards > 0 or delta <> 0;
  return new;
end;
$$;
revoke all on function private.product_activity() from public, anon, authenticated;

notify pgrst, 'reload schema';
