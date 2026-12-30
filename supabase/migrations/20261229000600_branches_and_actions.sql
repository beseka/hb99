-- 0006: Branches (8 per board) and Actions (8 per branch)
-- Tenant isolation is enforced both by RLS (user_id = auth.uid()) and by
-- composite foreign keys referencing (parent_id, user_id), making cross-tenant
-- attachment impossible even at the relational level.

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  board_id uuid not null,
  position smallint not null check (position between 0 and 7),
  name text not null default '' check (char_length(name) <= 120),
  note text not null default '' check (char_length(note) <= 2000),
  client_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (board_id, position),
  unique (id, user_id, board_id),
  foreign key (board_id, user_id)
    references public.boards(id, user_id)
    on delete cascade
);

create index branches_board_idx on public.branches (board_id);
create index branches_user_updated_idx on public.branches (user_id, updated_at);

alter table public.branches enable row level security;

create policy "branches_select_own"
  on public.branches
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "branches_insert_own"
  on public.branches
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "branches_update_own"
  on public.branches
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "branches_delete_own"
  on public.branches
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

create trigger branches_set_updated_at
  before update on public.branches
  for each row
  execute function private.set_updated_at();

create table public.actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  board_id uuid not null,
  branch_id uuid not null,
  position smallint not null check (position between 0 and 7),
  name text not null default '' check (char_length(name) <= 120),
  note text not null default '' check (char_length(note) <= 2000),
  mode public.plan_mode not null default 'once',
  target integer not null default 1 check (target between 1 and 9999),
  weekdays smallint[] not null default '{}'::smallint[]
    check (weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  start_date date not null default current_date,
  once_date date,
  weeks smallint check (weeks is null or weeks between 1 and 520),
  client_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, position),
  unique (id, user_id),
  foreign key (branch_id, user_id, board_id)
    references public.branches(id, user_id, board_id)
    on delete cascade,
  constraint actions_mode_consistency check (
    (mode = 'once'   and once_date is not null and weeks is null     and cardinality(weekdays) = 0)
    or
    (mode = 'weekly' and once_date is null     and weeks is not null and cardinality(weekdays) between 1 and 7)
    or
    (mode = 'count'  and once_date is null     and weeks is null     and cardinality(weekdays) = 0)
  )
);

create index actions_board_idx on public.actions (board_id);
create index actions_branch_idx on public.actions (branch_id);
create index actions_user_updated_idx on public.actions (user_id, updated_at);

alter table public.actions enable row level security;

create policy "actions_select_own"
  on public.actions
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "actions_insert_own"
  on public.actions
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "actions_update_own"
  on public.actions
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "actions_delete_own"
  on public.actions
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

create trigger actions_set_updated_at
  before update on public.actions
  for each row
  execute function private.set_updated_at();
