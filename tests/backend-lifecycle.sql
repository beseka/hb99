-- Run with pg_prove in a disposable local Supabase project only.
begin;
select plan(14);
insert into auth.users (id,email,raw_user_meta_data)
values ('abcdabcd-abcd-4abc-9abc-abcdabcd1234','lifecycle@example.com','{"name":"Deniz","picture":"https://example.com/p.png"}');
select is((select avatar_path from public.profiles where id='abcdabcd-abcd-4abc-9abc-abcdabcd1234'),'https://example.com/p.png','Metadata avatar');
update public.profiles set display_name='Manuel' where id='abcdabcd-abcd-4abc-9abc-abcdabcd1234';
update auth.users set raw_user_meta_data='{"name":"New name"}' where id='abcdabcd-abcd-4abc-9abc-abcdabcd1234';
select is((select display_name from public.profiles where id='abcdabcd-abcd-4abc-9abc-abcdabcd1234'),'Manuel','Preserve manually set name');
update public.user_plans set plan_id='pro' where user_id='abcdabcd-abcd-4abc-9abc-abcdabcd1234';
set local role authenticated;
select set_config('request.jwt.claim.sub','abcdabcd-abcd-4abc-9abc-abcdabcd1234',true);
select is(api.create_board('{"name":"A","start":"2024-01-01","end":"2024-01-02","branches":[{"name":"B","actions":[{"name":"C","mode":"daily","logs":["2024-01-01"]}]}]}')->>'name','A','First board');
select is(api.create_board('{"name":"D"}')->>'name','D','Pro can create two boards');
reset role;
select is((select board_ratio from private.board_progress where user_id='abcdabcd-abcd-4abc-9abc-abcdabcd1234' and board_name='A'),0.5::double precision,'One of two daily marks');
select is((select count(*)::int from cron.job where active and jobname in ('mandala-send-reminders','mandala-cleanup-deleted-boards')),2,'Cron jobs scheduled');
update public.boards set archived=(name='A'),deleted_at=now()-interval '31 days'
where user_id='abcdabcd-abcd-4abc-9abc-abcdabcd1234';
select is(jsonb_array_length(api.get_archives()),1,'Archive before maintenance');
insert into public.boards(user_id,name,deleted_at) values ('abcdabcd-abcd-4abc-9abc-abcdabcd1234','Recent',now()-interval '29 days');
select private.cleanup_deleted_boards();
select is((select count(*)::int from public.boards where user_id='abcdabcd-abcd-4abc-9abc-abcdabcd1234' and name='D'),0,'Remove old deletion');
select is((select count(*)::int from public.boards where user_id='abcdabcd-abcd-4abc-9abc-abcdabcd1234' and name='Recent'),1,'Retain recent deletion');
select is(jsonb_array_length(api.get_archives()),1,'Keep intentionally archived boards');
select is((select count(*)::int from public.action_logs where user_id='abcdabcd-abcd-4abc-9abc-abcdabcd1234'),1,'Keep historical completion');
insert into public.reminder_deliveries(user_id,kind,local_date) values ('abcdabcd-abcd-4abc-9abc-abcdabcd1234','daily',current_date);
delete from auth.users where id='abcdabcd-abcd-4abc-9abc-abcdabcd1234';
select is((select count(*)::int from public.profiles where id='abcdabcd-abcd-4abc-9abc-abcdabcd1234'),0,'Cascade profile');
select is((select count(*)::int from public.boards where user_id='abcdabcd-abcd-4abc-9abc-abcdabcd1234'),0,'Cascade boards');
select is((select count(*)::int from public.reminder_deliveries where user_id='abcdabcd-abcd-4abc-9abc-abcdabcd1234'),0,'Cascade deliveries');
select * from finish();
rollback;
