-- 0009: Domain validation helpers, service-only progress view, and api.* RPCs
-- All api.* functions run as SECURITY INVOKER so Postgres RLS is strictly
-- enforced as the calling authenticated user.

-- ---------------------------------------------------------------------------
-- 1. Domain validation helpers (mirroring apps/app/src/model.ts)
-- ---------------------------------------------------------------------------

create or replace function private.qualifies(
  p_mode public.plan_mode,
  p_start_date date,
  p_once_date date,
  p_weeks smallint,
  p_weekdays smallint[],
  p_day date
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_mode
    when 'once' then
      p_day = p_once_date
    when 'weekly' then
      p_start_date is not null
      and p_weeks is not null
      and p_day >= p_start_date
      and p_day <= (p_start_date + (7 * p_weeks - 1))
      and (extract(dow from p_day)::smallint = any(p_weekdays))
    when 'count' then
      true
  end;
$$;

create or replace function private.can_mark(
  p_action_id uuid,
  p_day date,
  p_today date
)
returns boolean
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_action public.actions%rowtype;
  v_already_done boolean;
  v_completed integer;
begin
  if p_day > p_today then
    return false;
  end if;

  select *
  into v_action
  from public.actions
  where id = p_action_id;

  if not found then
    return false;
  end if;

  select exists (
    select 1
    from public.action_logs
    where action_id = p_action_id
      and log_date = p_day
      and done = true
  )
  into v_already_done;

  if v_already_done then
    return true;
  end if;

  if not private.qualifies(
    v_action.mode,
    v_action.start_date,
    v_action.once_date,
    v_action.weeks,
    v_action.weekdays,
    p_day
  ) then
    return false;
  end if;

  select count(*)
  into v_completed
  from public.action_logs l
  where l.action_id = p_action_id
    and l.done = true
    and private.qualifies(
      v_action.mode,
      v_action.start_date,
      v_action.once_date,
      v_action.weeks,
      v_action.weekdays,
      l.log_date
    );

  return v_completed < v_action.target;
end;
$$;

-- Allow authenticated callers of security-invoker api.* functions to execute
-- ONLY these two pure domain helpers (private schema is NOT exposed to PostgREST).
grant usage on schema private to authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.qualifies(public.plan_mode, date, date, smallint, smallint[], date) to authenticated, service_role;
grant execute on function private.can_mark(uuid, date, date) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Service-only board progress view (for weekly summary reminder emails)
-- ---------------------------------------------------------------------------

create or replace view private.board_progress as
with action_stats as (
  select
    a.board_id,
    a.branch_id,
    a.id as action_id,
    case
      when trim(a.name) = '' then null
      when a.target <= 0 then 0.0
      else least(
        (
          select count(*)::double precision
          from public.action_logs l
          where l.action_id = a.id
            and l.done = true
            and private.qualifies(a.mode, a.start_date, a.once_date, a.weeks, a.weekdays, l.log_date)
        ) / a.target::double precision,
        1.0
      )
    end as ratio
  from public.actions a
),
branch_stats as (
  select
    br.board_id,
    br.id as branch_id,
    (trim(br.name) <> '' or exists (
      select 1 from action_stats s where s.branch_id = br.id and s.ratio is not null
    )) as is_active,
    coalesce(avg(s.ratio) filter (where s.ratio is not null), 0.0) as ratio
  from public.branches br
  left join action_stats s on s.branch_id = br.id
  group by br.board_id, br.id, br.name
)
select
  b.id as board_id,
  b.user_id,
  b.name as board_name,
  coalesce(avg(bs.ratio) filter (where bs.is_active), 0.0) as board_ratio
from public.boards b
left join branch_stats bs on bs.board_id = b.id
where b.deleted_at is null
group by b.id, b.user_id, b.name;

revoke all on private.board_progress from public, anon, authenticated;
grant select on private.board_progress to service_role;

-- ---------------------------------------------------------------------------
-- 3. api.get_board: fetch active board as nested JSON matching frontend Board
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
      and deleted_at is null;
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
                'target', a.target,
                'weekdays', to_jsonb(a.weekdays),
                'start', to_char(a.start_date, 'YYYY-MM-DD'),
                'once', coalesce(to_char(a.once_date, 'YYYY-MM-DD'), ''),
                'weeks', a.weeks,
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
-- 4. api.create_board: atomically create 1 board + 8 branches + 64 actions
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
  v_now timestamptz := now();
  v_board_id uuid;
  v_board_ts timestamptz;
  v_tz text;
  v_today date;
  v_b integer;
  v_a integer;
  v_br_json jsonb;
  v_br_id uuid;
  v_act_json jsonb;
  v_act_id uuid;
  v_mode public.plan_mode;
  v_once_date date;
  v_start_date date;
  v_weeks smallint;
  v_weekdays smallint[];
  v_target integer;
  v_log_text text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select timezone
  into v_tz
  from public.profiles
  where id = v_uid;

  v_tz := coalesce(v_tz, 'Europe/Istanbul');
  v_today := (v_now at time zone v_tz)::date;

  v_board_id := coalesce((p_payload ->> 'id')::uuid, gen_random_uuid());
  v_board_ts := coalesce((p_payload ->> 'client_updated_at')::timestamptz, v_now);

  if p_replace_existing then
    update public.boards
    set
      deleted_at = v_now,
      client_updated_at = greatest(client_updated_at, v_board_ts)
    where user_id = v_uid
      and deleted_at is null
      and id <> v_board_id;
  end if;

  insert into public.boards (
    id, user_id, name, note, color, icon, template_index, client_updated_at
  )
  values (
    v_board_id,
    v_uid,
    left(trim(coalesce(p_payload ->> 'name', '')), 120),
    left(coalesce(p_payload ->> 'note', ''), 2000),
    coalesce((p_payload ->> 'color')::smallint, 0),
    coalesce((p_payload ->> 'icon')::smallint, 0),
    (p_payload ->> 'template_index')::smallint,
    v_board_ts
  );

  for v_b in 0..7 loop
    v_br_json := coalesce(p_payload -> 'branches' -> v_b, '{}'::jsonb);
    v_br_id := coalesce((v_br_json ->> 'id')::uuid, gen_random_uuid());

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
      coalesce((v_br_json ->> 'client_updated_at')::timestamptz, v_board_ts)
    );

    for v_a in 0..7 loop
      v_act_json := coalesce(v_br_json -> 'actions' -> v_a, '{}'::jsonb);
      v_act_id := coalesce((v_act_json ->> 'id')::uuid, gen_random_uuid());
      v_start_date := coalesce(nullif(v_act_json ->> 'start', '')::date, v_today);
      v_once_date := nullif(v_act_json ->> 'once', '')::date;
      v_weeks := nullif(v_act_json ->> 'weeks', '')::smallint;
      v_target := greatest(1, least(9999, coalesce((v_act_json ->> 'target')::integer, 1)));

      select coalesce(array_agg(distinct (elem::smallint) order by (elem::smallint)), '{}'::smallint[])
      into v_weekdays
      from jsonb_array_elements_text(coalesce(v_act_json -> 'weekdays', '[]'::jsonb)) as elem;

      -- Derive canonical plan_mode (converting any legacy payloads cleanly)
      if v_once_date is not null then
        v_mode := 'once';
        v_weeks := null;
        v_weekdays := '{}'::smallint[];
      elsif cardinality(v_weekdays) > 0 then
        v_mode := 'weekly';
        if v_weeks is null then
          -- Convert legacy weekday-without-weeks plan to weekly
          v_weeks := greatest(1, least(520, ceil(v_target::numeric / cardinality(v_weekdays))::smallint));
        end if;
      else
        if coalesce(v_act_json ->> 'mode', '') = 'once' then
          v_mode := 'once';
          v_once_date := v_today;
          v_weeks := null;
        else
          v_mode := 'count';
          v_once_date := null;
          v_weeks := null;
        end if;
      end if;

      insert into public.actions (
        id, user_id, board_id, branch_id, position,
        name, note, mode, target, weekdays, start_date, once_date, weeks,
        client_updated_at
      )
      values (
        v_act_id,
        v_uid,
        v_board_id,
        v_br_id,
        v_a,
        left(trim(coalesce(v_act_json ->> 'name', '')), 120),
        left(coalesce(v_act_json ->> 'note', ''), 2000),
        v_mode,
        v_target,
        v_weekdays,
        v_start_date,
        v_once_date,
        v_weeks,
        coalesce((v_act_json ->> 'client_updated_at')::timestamptz, v_board_ts)
      );

      if jsonb_typeof(v_act_json -> 'logs') = 'array' then
        for v_log_text in
          select jsonb_array_elements_text(v_act_json -> 'logs')
        loop
          if v_log_text ~ '^\d{4}-\d{2}-\d{2}$' then
            insert into public.action_logs (action_id, log_date, user_id, done, client_updated_at)
            values (v_act_id, v_log_text::date, v_uid, true, v_board_ts)
            on conflict (action_id, log_date) do nothing;
          end if;
        end loop;
      end if;
    end loop;
  end loop;

  return api.get_board(v_board_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. api.set_log: idempotent LWW completion mark with server-side validation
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
  v_today date;
  v_applied boolean := false;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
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
  v_today := coalesce(p_today, (now() at time zone coalesce(v_tz, 'Europe/Istanbul'))::date);

  if p_done then
    if not private.can_mark(p_action_id, p_day, v_today) then
      return jsonb_build_object('status', 'rejected', 'reason', 'cannot_mark');
    end if;
  end if;

  insert into public.action_logs (action_id, log_date, user_id, done, client_updated_at)
  values (p_action_id, p_day, v_uid, p_done, p_client_updated_at)
  on conflict (action_id, log_date) do update
  set
    done = excluded.done,
    client_updated_at = excluded.client_updated_at
  where public.action_logs.client_updated_at <= excluded.client_updated_at
  returning true into v_applied;

  if coalesce(v_applied, false) then
    return jsonb_build_object('status', 'applied');
  else
    return jsonb_build_object('status', 'stale');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. api.push_changes: offline outbox batch sync (row-level LWW)
-- ---------------------------------------------------------------------------

create or replace function api.push_changes(p_changes jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_item jsonb;
  v_entity text;
  v_change_id text;
  v_ts timestamptz;
  v_rows integer;
  v_res jsonb;
  v_results jsonb := '[]'::jsonb;
  v_weekdays smallint[];
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if jsonb_typeof(coalesce(p_changes, '[]'::jsonb)) <> 'array' then
    raise exception 'changes_must_be_array' using errcode = '22023';
  end if;

  for v_item in
    select jsonb_array_elements(coalesce(p_changes, '[]'::jsonb))
  loop
    v_entity := v_item ->> 'entity';
    v_change_id := coalesce(v_item ->> 'change_id', '');
    v_ts := coalesce((v_item ->> 'client_updated_at')::timestamptz, v_now);

    begin
      if v_entity = 'profile' then
        update public.profiles
        set
          display_name = coalesce(left(trim(v_item -> 'data' ->> 'display_name'), 120), display_name),
          avatar_path = coalesce(left(v_item -> 'data' ->> 'avatar_path', 500), avatar_path),
          week_starts_monday = coalesce((v_item -> 'data' ->> 'week_starts_monday')::boolean, week_starts_monday),
          motion = coalesce((v_item -> 'data' ->> 'motion')::boolean, motion),
          appearance = coalesce((v_item -> 'data' ->> 'appearance')::public.appearance, appearance),
          timezone = coalesce(v_item -> 'data' ->> 'timezone', timezone),
          client_updated_at = v_ts
        where id = v_uid
          and client_updated_at <= v_ts;
        get diagnostics v_rows = row_count;
        v_res := jsonb_build_object('change_id', v_change_id, 'status', case when v_rows > 0 then 'applied' else 'stale' end);

      elsif v_entity = 'reminder_settings' then
        update public.reminder_settings
        set
          daily_enabled = coalesce((v_item -> 'data' ->> 'daily_enabled')::boolean, daily_enabled),
          daily_time = coalesce((v_item -> 'data' ->> 'daily_time')::time, daily_time),
          weekly_summary = coalesce((v_item -> 'data' ->> 'weekly_summary')::boolean, weekly_summary),
          client_updated_at = v_ts
        where user_id = v_uid
          and client_updated_at <= v_ts;
        get diagnostics v_rows = row_count;
        v_res := jsonb_build_object('change_id', v_change_id, 'status', case when v_rows > 0 then 'applied' else 'stale' end);

      elsif v_entity = 'board' then
        update public.boards
        set
          name = coalesce(left(trim(v_item -> 'data' ->> 'name'), 120), name),
          note = coalesce(left(v_item -> 'data' ->> 'note', 2000), note),
          color = coalesce((v_item -> 'data' ->> 'color')::smallint, color),
          icon = coalesce((v_item -> 'data' ->> 'icon')::smallint, icon),
          client_updated_at = v_ts
        where id = (v_item ->> 'id')::uuid
          and user_id = v_uid
          and deleted_at is null
          and client_updated_at <= v_ts;
        get diagnostics v_rows = row_count;
        v_res := jsonb_build_object('change_id', v_change_id, 'status', case when v_rows > 0 then 'applied' else 'stale' end);

      elsif v_entity = 'board_delete' then
        update public.boards
        set
          deleted_at = coalesce(deleted_at, v_now),
          client_updated_at = v_ts
        where id = (v_item ->> 'id')::uuid
          and user_id = v_uid
          and client_updated_at <= v_ts;
        get diagnostics v_rows = row_count;
        v_res := jsonb_build_object('change_id', v_change_id, 'status', case when v_rows > 0 then 'applied' else 'stale' end);

      elsif v_entity = 'branch' then
        update public.branches br
        set
          name = coalesce(left(trim(v_item -> 'data' ->> 'name'), 120), br.name),
          note = coalesce(left(v_item -> 'data' ->> 'note', 2000), br.note),
          client_updated_at = v_ts
        from public.boards b
        where br.id = (v_item ->> 'id')::uuid
          and br.user_id = v_uid
          and b.id = br.board_id
          and b.deleted_at is null
          and br.client_updated_at <= v_ts;
        get diagnostics v_rows = row_count;
        v_res := jsonb_build_object('change_id', v_change_id, 'status', case when v_rows > 0 then 'applied' else 'stale' end);

      elsif v_entity = 'action' then
        if v_item -> 'data' ? 'weekdays' then
          select coalesce(array_agg(distinct (elem::smallint) order by (elem::smallint)), '{}'::smallint[])
          into v_weekdays
          from jsonb_array_elements_text(coalesce(v_item -> 'data' -> 'weekdays', '[]'::jsonb)) as elem;
        else
          v_weekdays := null;
        end if;

        update public.actions a
        set
          name = coalesce(left(trim(v_item -> 'data' ->> 'name'), 120), a.name),
          note = coalesce(left(v_item -> 'data' ->> 'note', 2000), a.note),
          mode = coalesce((v_item -> 'data' ->> 'mode')::public.plan_mode, a.mode),
          target = coalesce((v_item -> 'data' ->> 'target')::integer, a.target),
          weekdays = coalesce(v_weekdays, a.weekdays),
          start_date = coalesce((v_item -> 'data' ->> 'start_date')::date, a.start_date),
          once_date = case
            when v_item -> 'data' ? 'once_date' then nullif(v_item -> 'data' ->> 'once_date', '')::date
            else a.once_date
          end,
          weeks = case
            when v_item -> 'data' ? 'weeks' then nullif(v_item -> 'data' ->> 'weeks', '')::smallint
            else a.weeks
          end,
          client_updated_at = v_ts
        from public.boards b
        where a.id = (v_item ->> 'id')::uuid
          and a.user_id = v_uid
          and b.id = a.board_id
          and b.deleted_at is null
          and a.client_updated_at <= v_ts;
        get diagnostics v_rows = row_count;
        v_res := jsonb_build_object('change_id', v_change_id, 'status', case when v_rows > 0 then 'applied' else 'stale' end);

      elsif v_entity = 'log' then
        v_res := api.set_log(
          (v_item -> 'data' ->> 'action_id')::uuid,
          (v_item -> 'data' ->> 'log_date')::date,
          (v_item -> 'data' ->> 'done')::boolean,
          v_ts,
          nullif(v_item -> 'data' ->> 'today', '')::date
        );
        v_res := v_res || jsonb_build_object('change_id', v_change_id);

      else
        v_res := jsonb_build_object('change_id', v_change_id, 'status', 'rejected', 'reason', 'unknown_entity');
      end if;

    exception when others then
      v_res := jsonb_build_object(
        'change_id', v_change_id,
        'status', 'rejected',
        'reason', sqlerrm
      );
    end;

    v_results := v_results || jsonb_build_array(v_res);
  end loop;

  return jsonb_build_object(
    'server_time', v_now,
    'results', v_results
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. api.pull_changes: incremental (or full) sync pull since timestamp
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
  v_now timestamptz := now();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'server_time', v_now,
    'profile', (
      select to_jsonb(p)
      from public.profiles p
      where p.id = v_uid
        and (p_since is null or p.updated_at > p_since)
    ),
    'reminder_settings', (
      select to_jsonb(r)
      from public.reminder_settings r
      where r.user_id = v_uid
        and (p_since is null or r.updated_at > p_since)
    ),
    'boards', (
      select coalesce(jsonb_agg(to_jsonb(b) order by b.created_at), '[]'::jsonb)
      from public.boards b
      where b.user_id = v_uid
        and (p_since is null or b.updated_at > p_since)
    ),
    'branches', (
      select coalesce(jsonb_agg(to_jsonb(br) order by br.board_id, br.position), '[]'::jsonb)
      from public.branches br
      where br.user_id = v_uid
        and (p_since is null or br.updated_at > p_since)
    ),
    'actions', (
      select coalesce(jsonb_agg(to_jsonb(a) order by a.branch_id, a.position), '[]'::jsonb)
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

grant execute on function api.get_board(uuid) to authenticated;
grant execute on function api.create_board(jsonb, boolean) to authenticated;
grant execute on function api.set_log(uuid, date, boolean, timestamptz, date) to authenticated;
grant execute on function api.push_changes(jsonb) to authenticated;
grant execute on function api.pull_changes(timestamptz) to authenticated;
