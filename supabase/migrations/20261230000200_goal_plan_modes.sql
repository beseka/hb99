-- PostgreSQL requires enum additions to be committed before first use.
alter type public.plan_mode add value if not exists 'daily';
alter type public.plan_mode add value if not exists 'weekdays';
