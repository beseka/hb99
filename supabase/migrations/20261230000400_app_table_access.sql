-- SECURITY INVOKER RPCs need table privileges in addition to row policies.
-- Keep private data behind the existing owner-only RLS policies.
grant select on public.plans to anon, authenticated;
grant select on public.user_plans to authenticated;
grant select, update on public.profiles, public.reminder_settings to authenticated;
grant select, insert, update on public.boards, public.branches,
  public.actions, public.action_logs to authenticated;

-- Only the reminder worker can record email deliveries.
grant select on public.profiles, public.reminder_settings to service_role;
grant select, insert on public.reminder_deliveries to service_role;

notify pgrst, 'reload schema';
