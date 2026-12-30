-- 0002: Domain enums, subscription plans, and user plan assignments

create type public.appearance as enum (
  'ink',
  'night',
  'fuji',
  'forest',
  'sakura',
  'mono'
);

create type public.plan_mode as enum (
  'once',
  'weekly',
  'count'
);

create type public.reminder_kind as enum (
  'daily',
  'weekly'
);

-- Plan catalog (read-only for clients, managed via migrations / service_role)
create table public.plans (
  id text primary key check (char_length(id) between 1 and 32),
  max_boards smallint not null check (max_boards > 0),
  created_at timestamptz not null default now()
);

alter table public.plans enable row level security;

create policy "plans_select_all"
  on public.plans
  for select
  to anon, authenticated
  using (true);

insert into public.plans (id, max_boards)
values
  ('free', 1),
  ('pro', 20)
on conflict (id) do nothing;

-- Per-user plan assignment (users can read their own plan; only service_role/triggers write)
create table public.user_plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan_id text not null default 'free' references public.plans(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_plans enable row level security;

create policy "user_plans_select_own"
  on public.user_plans
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create trigger user_plans_set_updated_at
  before update on public.user_plans
  for each row
  execute function private.set_updated_at();
