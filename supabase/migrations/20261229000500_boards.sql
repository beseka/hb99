-- 0005: Boards table with soft-delete tombstones and plan-based board limit

create table public.boards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 120),
  note text not null default '' check (char_length(note) <= 2000),
  color smallint not null default 0 check (color between 0 and 15),
  icon smallint not null default 0 check (icon between 0 and 15),
  template_index smallint check (template_index is null or template_index between 0 and 31),
  deleted_at timestamptz,
  client_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Composite unique key enables tenant-safe FKs from child tables
  unique (id, user_id)
);

create index boards_user_active_idx
  on public.boards (user_id)
  where deleted_at is null;

create index boards_user_updated_idx
  on public.boards (user_id, updated_at);

alter table public.boards enable row level security;

create policy "boards_select_own"
  on public.boards
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "boards_insert_own"
  on public.boards
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "boards_update_own"
  on public.boards
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "boards_delete_own"
  on public.boards
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Enforce per-user active board quota based on user_plans -> plans.max_boards
create or replace function private.enforce_board_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max_boards smallint;
  v_active_count integer;
begin
  -- Only enforce when creating an active board or restoring a soft-deleted board
  if new.deleted_at is not null then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.deleted_at is null then
    return new;
  end if;

  -- Lock the user's plan row to serialize concurrent board creations
  select p.max_boards
  into v_max_boards
  from public.user_plans up
  join public.plans p on p.id = up.plan_id
  where up.user_id = new.user_id
  for update of up;

  if v_max_boards is null then
    v_max_boards := 1;
  end if;

  select count(*)
  into v_active_count
  from public.boards b
  where b.user_id = new.user_id
    and b.deleted_at is null
    and b.id <> new.id;

  if v_active_count >= v_max_boards then
    raise exception 'board_limit_exceeded: maximum % active board(s) allowed on current plan', v_max_boards
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger boards_enforce_limit
  before insert or update of deleted_at on public.boards
  for each row
  execute function private.enforce_board_limit();

create trigger boards_set_updated_at
  before update on public.boards
  for each row
  execute function private.set_updated_at();
