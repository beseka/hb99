-- 0003: User profiles (1:1 with auth.users)

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 120),
  avatar_path text not null default '' check (char_length(avatar_path) <= 500),
  week_starts_monday boolean not null default true,
  motion boolean not null default true,
  appearance public.appearance not null default 'ink',
  timezone text not null default 'Europe/Istanbul',
  client_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create trigger profiles_validate_timezone
  before insert or update of timezone on public.profiles
  for each row
  execute function private.validate_timezone();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function private.set_updated_at();
