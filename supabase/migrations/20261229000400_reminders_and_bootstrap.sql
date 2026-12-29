-- 0004: Reminder settings, delivery log, and new-user bootstrap trigger

create table public.reminder_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_enabled boolean not null default true,
  daily_time time not null default '09:00',
  weekly_summary boolean not null default false,
  client_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.reminder_settings enable row level security;

create policy "reminder_settings_select_own"
  on public.reminder_settings
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "reminder_settings_update_own"
  on public.reminder_settings
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create trigger reminder_settings_set_updated_at
  before update on public.reminder_settings
  for each row
  execute function private.set_updated_at();

-- Idempotency table preventing duplicate reminder emails per user/kind/local_date
-- Only service_role (Edge Function) inserts into this table.
create table public.reminder_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind public.reminder_kind not null,
  local_date date not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, local_date)
);

alter table public.reminder_deliveries enable row level security;

create policy "reminder_deliveries_select_own"
  on public.reminder_deliveries
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Bootstrap profile, free plan, and reminder settings whenever a user signs up
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Kullanıcı'
  );
  v_name := left(v_name, 120);

  insert into public.profiles (id, display_name)
  values (new.id, v_name)
  on conflict (id) do nothing;

  insert into public.user_plans (user_id, plan_id)
  values (new.id, 'free')
  on conflict (user_id) do nothing;

  insert into public.reminder_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();
