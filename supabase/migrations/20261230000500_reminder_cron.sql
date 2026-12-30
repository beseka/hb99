-- 0013: Scheduled jobs via pg_cron + pg_net
-- 1) mandala-send-reminders: runs every 15 minutes and invokes the send-reminders Edge Function
--    using secrets stored safely in Supabase Vault ('project_url' and 'cron_secret').
-- 2) mandala-cleanup-deleted-boards: runs daily at 03:00 UTC to purge boards soft-deleted > 30 days ago.

create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

create or replace function private.invoke_send_reminders()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url
  from vault.decrypted_secrets
  where name = 'project_url'
  limit 1;

  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'cron_secret'
  limit 1;

  if v_url is null or v_secret is null then
    return;
  end if;

  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_secret
    ),
    body := '{}'::jsonb
  );
end;
$$;

create or replace function private.cleanup_deleted_boards()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.boards
  where deleted_at is not null
    and deleted_at < now() - interval '30 days';
end;
$$;

revoke all on function private.invoke_send_reminders() from public, anon, authenticated;
revoke all on function private.cleanup_deleted_boards() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'mandala-send-reminders') then
    perform cron.unschedule('mandala-send-reminders');
  end if;
  if exists (select 1 from cron.job where jobname = 'mandala-cleanup-deleted-boards') then
    perform cron.unschedule('mandala-cleanup-deleted-boards');
  end if;
end;
$$;

select cron.schedule(
  'mandala-send-reminders',
  '*/15 * * * *',
  $$ select private.invoke_send_reminders(); $$
);

select cron.schedule(
  'mandala-cleanup-deleted-boards',
  '0 3 * * *',
  $$ select private.cleanup_deleted_boards(); $$
);
