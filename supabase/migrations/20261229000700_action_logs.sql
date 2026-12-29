-- 0007: Action completion logs (idempotent LWW rows for offline sync)
-- Unmarking an action sets done = false instead of deleting the row so offline
-- unmarks and online marks resolve deterministically via client_updated_at.

create table public.action_logs (
  action_id uuid not null,
  log_date date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  done boolean not null default true,
  client_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (action_id, log_date),
  foreign key (action_id, user_id)
    references public.actions(id, user_id)
    on delete cascade
);

create index action_logs_user_updated_idx
  on public.action_logs (user_id, updated_at);

create index action_logs_user_done_date_idx
  on public.action_logs (user_id, log_date)
  where done = true;

alter table public.action_logs enable row level security;

create policy "action_logs_select_own"
  on public.action_logs
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "action_logs_insert_own"
  on public.action_logs
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "action_logs_update_own"
  on public.action_logs
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "action_logs_delete_own"
  on public.action_logs
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

create trigger action_logs_set_updated_at
  before update on public.action_logs
  for each row
  execute function private.set_updated_at();
