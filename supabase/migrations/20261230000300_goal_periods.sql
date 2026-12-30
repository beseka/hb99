-- Let the reminders function embed the associated profile via PostgREST.
alter table public.reminder_settings
  add constraint reminder_settings_profile_fkey
  foreign key (user_id) references public.profiles(id) on delete cascade;

-- One inclusive period for each goal. Keep existing logs, including history
-- outside the active period. Recalculate targets when the period changes.
alter table public.boards
  add column start_date date not null default current_date,
  add column end_date date not null default (current_date + interval '1 year' - interval '1 day')::date,
  add column archived boolean not null default false,
  add constraint valid_goal_period check (start_date <= end_date),
  add constraint archives_are_inactive check (not archived or deleted_at is not null);

with ranges as (
  select a.board_id, min(least(a.start_date, l.log_date)) as first_day,
         max(greatest(a.start_date, l.log_date)) as last_day
  from public.actions a
  left join public.action_logs l on l.action_id = a.id and l.done
  where trim(a.name) <> ''
  group by a.board_id
)
update public.boards b set
  start_date = least(b.start_date, r.first_day),
  end_date = greatest(b.end_date, r.last_day)
from ranges r where r.board_id = b.id;

drop view private.board_progress;
drop function private.qualifies(public.plan_mode, date, date, smallint, smallint[], date);
alter table public.actions
  drop constraint actions_mode_consistency,
  drop constraint actions_target_check,
  add column added_on date;
update public.actions a set
  added_on = case when a.mode = 'weekly' and a.start_date > b.start_date then a.start_date end,
  mode = case
    when a.mode = 'weekly' and cardinality(a.weekdays) = 7 then 'daily'::public.plan_mode
    when a.mode = 'weekly' then 'weekdays'::public.plan_mode
    when a.mode = 'count' and a.target = 1 then 'once'::public.plan_mode
    else a.mode end,
  weekdays = case when cardinality(a.weekdays) = 7 then '{}'::smallint[] else a.weekdays end,
  target = case when a.mode = 'count' then a.target else 1 end
from public.boards b where b.id = a.board_id;
alter table public.actions rename column target to repeats;
alter table public.actions
  drop column start_date, drop column once_date, drop column weeks,
  add constraint valid_repeat_count check (repeats > 0 and (mode <> 'weekly' or repeats <= 7)),
  add constraint valid_weekdays check (
    (mode = 'weekdays' and cardinality(weekdays) between 1 and 7)
    or (mode <> 'weekdays' and cardinality(weekdays) = 0)
  );

-- The profile is the single source of truth for calendar week boundaries.
create or replace function private.week_start(day date, monday boolean)
returns date language sql immutable set search_path = '' as $$
  select day - ((extract(dow from day)::int + case when monday then 6 else 0 end) % 7)
$$;

create or replace function private.can_mark(p_action_id uuid, p_day date, p_today date)
returns boolean language plpgsql stable security invoker set search_path = '' as $$
declare
  a public.actions%rowtype;
  first_day date;
  last_day date;
  monday boolean;
begin
  select * into a from public.actions where id = p_action_id;
  if not found or trim(a.name) = '' or p_day > p_today then return false; end if;
  select greatest(b.start_date, a.added_on), b.end_date, p.week_starts_monday
  into first_day, last_day, monday
  from public.boards b join public.profiles p on p.id = b.user_id
  where b.id = a.board_id and b.deleted_at is null;
  if not found or p_day not between first_day and last_day then return false; end if;
  if a.mode = 'daily' then return true; end if;
  if a.mode = 'weekdays' then return extract(dow from p_day)::smallint = any(a.weekdays); end if;
  if a.mode = 'weekly' then
    first_day := greatest(first_day, private.week_start(p_day, monday));
    last_day := least(last_day, private.week_start(p_day, monday) + 6);
  end if;
  return (select count(*) from public.action_logs l
          where l.action_id = a.id and l.done and l.log_date between first_day and last_day
          and l.log_date <> p_day) < case when a.mode = 'once' then 1 else a.repeats end;
end;
$$;
revoke all on function private.week_start(date, boolean) from public;
grant execute on function private.week_start(date, boolean) to authenticated, service_role;

-- Handle partial weeks without expanding the whole period into individual days.
create or replace view private.board_progress as
with plans as (
  select a.*, greatest(b.start_date, a.added_on) as lo, b.end_date as hi,
         p.week_starts_monday as monday
  from public.actions a join public.boards b on b.id = a.board_id
  join public.profiles p on p.id = b.user_id
  where b.deleted_at is null and trim(a.name) <> ''
), spans as (
  select *, greatest(0, hi - lo + 1) as days,
         greatest(0, least(hi, private.week_start(lo, monday) + 6) - lo + 1) as first_week
  from plans
), totals as (
  select s.*,
    case mode
      when 'once' then 1
      when 'count' then repeats
      when 'daily' then days
      when 'weekdays' then (days / 7) * cardinality(weekdays) + (
        select count(*) from generate_series(0, days % 7 - 1) d
        where extract(dow from lo + d)::smallint = any(weekdays))
      when 'weekly' then least(first_week, repeats) + ((days-first_week)/7)*repeats
                         + least((days-first_week)%7, repeats)
    end as target_count
  from spans s
), action_stats as (
  select a.branch_id, case when a.target_count = 0 then 0.0
    else least(1.0, (select coalesce(sum(w.n),0)::double precision from (
      select case when a.mode = 'weekly' then least(count(*), a.repeats) else count(*) end n
      from public.action_logs l
      where l.action_id = a.id and l.done and l.log_date between a.lo and a.hi
        and (a.mode <> 'weekdays' or extract(dow from l.log_date)::smallint = any(a.weekdays))
      group by private.week_start(l.log_date, a.monday)
    ) w) / a.target_count) end as ratio
  from totals a
), branch_stats as (
  select br.board_id, coalesce(avg(s.ratio), 0.0) as ratio
  from public.branches br left join action_stats s on s.branch_id = br.id
  group by br.board_id, br.id, br.name
  having trim(br.name) <> '' or count(s.ratio) > 0
)
select b.id as board_id, b.user_id, b.name as board_name, coalesce(avg(bs.ratio),0.0) as board_ratio
from public.boards b left join branch_stats bs on bs.board_id = b.id
where b.deleted_at is null group by b.id, b.user_id, b.name;
revoke all on private.board_progress from public, anon, authenticated;
grant select on private.board_progress to service_role;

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
    'monday', (select week_starts_monday from public.profiles where id = v_uid),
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
create or replace function api.get_archives()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(api.get_board(id) order by deleted_at desc), '[]'::jsonb)
  from public.boards where user_id = auth.uid() and archived;
$$;
revoke all on function api.get_archives() from public, anon;
grant execute on function api.get_archives() to authenticated;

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
  v_start_date date;
  v_weekdays smallint[];
  v_repeats integer;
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
      archived = true,
      client_updated_at = greatest(client_updated_at, v_board_ts)
    where user_id = v_uid
      and deleted_at is null
      and id <> v_board_id;
  end if;

  v_start_date := coalesce((p_payload ->> 'start')::date, v_today);
  insert into public.boards (
    id, user_id, name, note, color, icon, template_index, start_date, end_date, client_updated_at
  )
  values (
    v_board_id,
    v_uid,
    left(trim(coalesce(p_payload ->> 'name', '')), 120),
    left(coalesce(p_payload ->> 'note', ''), 2000),
    coalesce((p_payload ->> 'color')::smallint, 0),
    coalesce((p_payload ->> 'icon')::smallint, 0),
    (p_payload ->> 'template_index')::smallint,
    v_start_date,
    coalesce((p_payload ->> 'end')::date, (v_start_date + interval '1 year' - interval '1 day')::date),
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
      v_mode := coalesce((v_act_json ->> 'mode')::public.plan_mode, 'once');
      v_repeats := coalesce((v_act_json ->> 'repeats')::integer, 1);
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
        left(trim(coalesce(v_act_json ->> 'name', '')), 120),
        left(coalesce(v_act_json ->> 'note', ''), 2000),
        v_mode,
        v_repeats,
        v_weekdays,
        nullif(v_act_json ->> 'addedOn', '')::date,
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
          start_date = coalesce((v_item -> 'data' ->> 'start')::date, start_date),
          end_date = coalesce((v_item -> 'data' ->> 'end')::date, end_date),
          icon = coalesce((v_item -> 'data' ->> 'icon')::smallint, icon),
          client_updated_at = v_ts
        where id = (v_item ->> 'id')::uuid
          and user_id = v_uid
          and deleted_at is null
          and client_updated_at <= v_ts;
        get diagnostics v_rows = row_count;
        v_res := jsonb_build_object('change_id', v_change_id, 'status', case when v_rows > 0 then 'applied' else 'stale' end);

      elsif v_entity in ('board_delete', 'board_archive') then
        update public.boards
        set
          archived = (v_entity = 'board_archive'),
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
          repeats = coalesce((v_item -> 'data' ->> 'repeats')::integer, a.repeats),
          weekdays = coalesce(v_weekdays, a.weekdays),
          added_on = case when v_item -> 'data' ? 'addedOn'
            then (v_item -> 'data' ->> 'addedOn')::date else a.added_on end,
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
