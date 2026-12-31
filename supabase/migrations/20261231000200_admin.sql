-- Manual approval only. NULL allows setup but never releases report data.
create table private.admins (
  user_id uuid primary key references auth.users on delete cascade,
  factor_id uuid unique
);
create table private.admin_reads (
  actor uuid not null,
  report text not null,
  read_at timestamptz not null default now()
);
create index admin_reads_time on private.admin_reads(read_at);
alter table private.admins enable row level security;
alter table private.admin_reads enable row level security;
revoke all on private.admins, private.admin_reads from public, anon, authenticated;

create function private.admin_access() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  approved uuid;
  active_factor uuid;
  assurance text;
  verified_at timestamptz;
begin
  select a.factor_id, s.factor_id, s.aal::text into approved, active_factor, assurance
    from private.admins a join auth.users u on u.id=a.user_id
    join auth.sessions s on s.user_id=u.id
    where u.id=auth.uid() and s.id=(auth.jwt()->>'session_id')::uuid
      and u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
      and (s.not_after is null or s.not_after > now());
  if not found then return jsonb_build_object('access','denied'); end if;
  if approved is null then return jsonb_build_object('access','setup'); end if;
  if not exists (select from auth.mfa_factors where id=approved and user_id=auth.uid()
      and status='verified' and factor_type='totp') then
    return jsonb_build_object('access','denied');
  end if;
  select max(to_timestamp((m->>'timestamp')::double precision)) into verified_at
    from jsonb_array_elements(auth.jwt()->'amr') m where m->>'method'='totp';
  if assurance='aal2' and auth.jwt()->>'aal'='aal2' and active_factor=approved
      and verified_at between now()-interval '15 minutes' and now()+interval '5 seconds' then
    return jsonb_build_object('access','ok','seconds',floor(extract(epoch from verified_at-now()))+900);
  end if;
  return jsonb_build_object('access','verify','factor',approved);
end;
$$;
revoke all on function private.admin_access() from public, anon, authenticated;

create function private.activity_report(days integer) returns jsonb
language sql stable set search_path = '' as $$
  with bounds as (
    select (now() at time zone 'Europe/Istanbul')::date - days + 1 as first_day
  ), views as materialized (
    select (seen_at at time zone 'Europe/Istanbul')::date as day, seen_at, visitor, page
    from private.page_views, bounds
    where seen_at >= (first_day::timestamp at time zone 'Europe/Istanbul')
  ), visitors as (
    select visitor, min(seen_at) as arrived from views where page='landing' group by visitor
  ), funnel as (
    select count(*) as visitors, count(c.user_id) as converted
    from visitors v left join private.conversions c on c.visitor=v.visitor and c.registered_at>=v.arrived
  ), usage as (
    select user_id, bool_or(day<first_day) as prior, bool_or(day>=first_day) as present
      from private.product_days, bounds where day>=first_day-days group by user_id
  ), engagement as (
    select count(*) filter(where present) as active, count(*) filter(where prior) as previous,
      count(*) filter(where prior and present) as retained from usage
  ), accounts as (
    select count(*) as total, count(*) filter(where email_confirmed_at is not null) as confirmed,
      count(*) filter(where created_at >= (first_day::timestamp at time zone 'Europe/Istanbul')) as signups
    from auth.users, bounds where deleted_at is null
  ), activity as (
    select day, count(*) as active, sum(boards) as boards, sum(completions) as completions
      from private.product_days, bounds where day>=first_day group by day
  ), traffic as (
    select day, count(*) as views, count(distinct visitor) filter(where page='landing') as visitors
      from views group by day
  ), registrations as (
    select (created_at at time zone 'Europe/Istanbul')::date as day, count(*) as signups
      from auth.users, bounds where deleted_at is null
      and created_at >= (first_day::timestamp at time zone 'Europe/Istanbul') group by 1
  ), series as (
    select day, coalesce(active,0) as active, coalesce(boards,0) as boards,
      coalesce(completions,0) as completions, coalesce(views,0) as views,
      coalesce(visitors,0) as visitors, coalesce(signups,0) as signups
    from (select first_day+generate_series(0,days-1) as day from bounds) calendar
    left join traffic using(day) left join activity using(day) left join registrations using(day)
  ), pages as (
    select page, count(*) as views, count(distinct visitor) as visitors from views group by page
  )
  select to_jsonb(accounts) || to_jsonb(engagement) || to_jsonb(funnel) || jsonb_build_object(
    'started', started, 'complete', started < first_day-days,
    'daily',(select jsonb_agg(series order by day) from series),
    'pages',coalesce((select jsonb_agg(pages order by views desc,page) from pages),'[]'::jsonb)
  ) from accounts, engagement, funnel, bounds, private.activity_start
$$;
revoke all on function private.activity_report(integer) from public, anon, authenticated;

create function private.account_report(term text, page_number integer) returns jsonb
language sql stable set search_path = '' as $$
  with matches as (
    select u.id, p.display_name as name, u.email, u.created_at as registered,
      u.last_sign_in_at as login, u.email_confirmed_at is not null as confirmed
    from auth.users u left join public.profiles p on p.id=u.id
    where u.deleted_at is null and (term='' or strpos(lower(p.display_name),lower(term))>0
      or strpos(lower(u.email),lower(term))>0)
  ), rows as (
    select * from matches order by registered desc,id limit 20 offset page_number*20
  )
  select jsonb_build_object('count',(select count(*) from matches),
    'rows',coalesce((select jsonb_agg(to_jsonb(r)-'id' order by registered desc,id) from rows r),'[]'::jsonb))
$$;
revoke all on function private.account_report(text,integer) from public, anon, authenticated;

-- This is the only entry point to the private reads. Recheck access for every request.
create function api.admin_report(p_report text, p_days integer default 30,
    p_term text default '', p_page integer default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  permission jsonb := private.admin_access();
begin
  perform set_config('response.headers','[{"Cache-Control":"private, no-store"}]',true);
  if permission->>'access' is distinct from 'ok' or p_report='check' then return permission; end if;
  if p_report is null or p_report not in ('overview','users') or p_days is null or p_days not in (7,30,90)
      or p_term is null or char_length(p_term)>100 or p_page is null or p_page not between 0 and 1000000 then
    raise exception 'invalid_report' using errcode = '22023';
  end if;
  insert into private.admin_reads(actor,report) values(auth.uid(),p_report);
  if p_report='users' then
    return permission || private.account_report(trim(p_term),p_page);
  end if;
  return permission || private.activity_report(p_days);
end;
$$;
revoke all on function api.admin_report(text,integer,text,integer) from public, anon, authenticated;
grant execute on function api.admin_report(text,integer,text,integer) to authenticated;

select cron.schedule('mandala-cleanup-analytics','20 3 * * *',$job$
  delete from private.visit_budget where minute < now()-interval '1 day';
  delete from private.page_views where seen_at < now()-interval '90 days';
  delete from private.conversions where registered_at < now()-interval '90 days';
  delete from private.product_days where day < (now() at time zone 'Europe/Istanbul')::date-180;
  delete from private.admin_reads where read_at < now()-interval '90 days';
$job$);
notify pgrst, 'reload schema';
