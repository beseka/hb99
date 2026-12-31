-- All dates are Istanbul calendar days. No goal content, URLs or IPs are collected.
create table private.activity_start (
  started date primary key default (now() at time zone 'Europe/Istanbul')::date
);
insert into private.activity_start default values;

create table private.product_days (
  day date not null,
  user_id uuid not null references auth.users on delete cascade,
  boards integer not null default 0,
  completions integer not null default 0,
  primary key (day, user_id)
);
create index product_days_user on private.product_days(user_id, day desc);

-- Use actual database writes, never a client-supplied date or a pageview, for retention.
create function private.product_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  added integer := 0;
  checked integer := 0;
begin
  if tg_table_name = 'boards' and tg_op = 'INSERT' then added := 1; end if;
  if tg_table_name = 'action_logs' then
    if new.done and (tg_op = 'INSERT' or not old.done) then checked := 1; end if;
  end if;
  insert into private.product_days as d(day, user_id, boards, completions)
    values ((now() at time zone 'Europe/Istanbul')::date, new.user_id, added, checked)
    on conflict (day, user_id) do update
      set boards = d.boards + excluded.boards, completions = d.completions + excluded.completions
      where excluded.boards > 0 or excluded.completions > 0;
  return new;
end;
$$;
revoke all on function private.product_activity() from public, anon, authenticated;

create trigger activity_board after insert or update on public.boards
  for each row execute function private.product_activity();
create trigger activity_branch after insert or update on public.branches
  for each row execute function private.product_activity();
create trigger activity_action after insert or update on public.actions
  for each row execute function private.product_activity();
create trigger activity_log after insert or update on public.action_logs
  for each row execute function private.product_activity();

create table private.page_views (
  seen_at timestamptz not null default now(),
  visitor uuid not null,
  page text not null
);
create index page_views_time on private.page_views(seen_at);
create index page_views_visitor on private.page_views(visitor, seen_at desc);

-- A visitor and a confirmed account can each convert only once.
create table private.conversions (
  visitor uuid primary key,
  user_id uuid unique not null references auth.users on delete cascade,
  registered_at timestamptz not null
);
create table private.visit_budget (
  minute timestamptz primary key,
  requests integer not null
);

revoke all on private.product_days, private.activity_start, private.page_views,
  private.conversions, private.visit_budget from public, anon, authenticated;
alter table private.product_days enable row level security;
alter table private.activity_start enable row level security;
alter table private.page_views enable row level security;
alter table private.conversions enable row level security;
alter table private.visit_budget enable row level security;

-- Only the write-only endpoint is public. Never accept a user id, success event or timestamp.
create function public.record_visit(p_visitor uuid, p_page text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
begin
  if p_visitor is null or p_page is null or p_page not in
     ('landing','signup','login','setup','overview','board','today','analysis','ready') then
    raise exception 'invalid_event' using errcode = '22023';
  end if;
  -- Bound storage even when clients rotate identifiers. Drop excess traffic silently.
  insert into private.visit_budget as b values (date_trunc('minute',now()),1)
    on conflict (minute) do update set requests=b.requests+1 where b.requests < 3000;
  if not found then return; end if;
  if exists (select 1 from private.page_views where visitor=p_visitor
      and seen_at > now()-interval '1 minute' offset 59) then return; end if;

  insert into private.page_views(visitor,page) values (p_visitor,p_page);
  if actor is not null and p_page <> 'landing' then
    insert into private.conversions(visitor,user_id,registered_at)
      select p_visitor, u.id, u.created_at from auth.users u
      where u.id=actor and u.email_confirmed_at is not null
        and u.created_at >= now()-interval '7 days'
        and exists (select from private.page_views v where v.visitor=p_visitor
          and v.page='landing' and v.seen_at between u.created_at-interval '7 days' and u.created_at)
      on conflict do nothing;
  end if;
end;
$$;
revoke all on function public.record_visit(uuid,text) from public, anon, authenticated;
grant execute on function public.record_visit(uuid,text) to anon, authenticated;
