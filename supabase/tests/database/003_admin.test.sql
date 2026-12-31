begin;
select no_plan();

-- All fixtures and grant changes roll back.
insert into auth.users(id,email,email_confirmed_at,created_at,raw_user_meta_data)
values ('a1111111-1111-4111-8111-111111111111','admin-test@example.invalid',now(),now()-interval '1 day','{"full_name":"Test User","role":"admin"}'),
       ('b1111111-1111-4111-8111-111111111111','other-test@example.invalid',now(),now()-interval '2 days','{}');
insert into auth.sessions(id,user_id,aal,factor_id) values
  ('c1111111-1111-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111','aal1',null);
insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values
  ('d1111111-1111-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111','totp','unverified',now(),now());

set local role anon;
select throws_ok($$select api.admin_report('users')$$,'42501',null,'Anonymous reporting denied');
select throws_ok($$select * from private.page_views$$,'42501',null,'No reading visits');
select throws_ok($$select public.record_visit(gen_random_uuid(), 'account_created')$$,'22023',null,'Clients cannot submit registrations');
select lives_ok($$select public.record_visit('e1111111-1111-4111-8111-111111111111','landing')$$,'Anonymous landing visits accepted');
reset role;
update private.page_views set seen_at=now()-interval '2 days' where visitor='e1111111-1111-4111-8111-111111111111';

select set_config('request.jwt.claims', jsonb_build_object(
  'sub','a1111111-1111-4111-8111-111111111111','aal','aal1','session_id','c1111111-1111-4111-8111-111111111111',
  'amr',jsonb_build_array(jsonb_build_object('method','password','timestamp',extract(epoch from now()))))::text,true);
set local role authenticated;
select is(api.admin_report('users'), '{"access":"denied"}'::jsonb, 'User metadata grants no permissions');
select throws_ok($$insert into private.admins(user_id) values(auth.uid())$$,'42501',null,'No self-assignment');
select throws_ok($$select private.account_report('',0)$$,'42501',null,'No direct reads');
select lives_ok($$select public.record_visit('e1111111-1111-4111-8111-111111111111','ready')$$,'Confirmed account linked');
select lives_ok($$select public.record_visit('e1111111-1111-4111-8111-111111111111','board')$$,'Link is idempotent');
reset role;

insert into private.admins(user_id) values(auth.uid());
set local role authenticated;
select is(api.admin_report('users')->>'access','ok','Password login works with abandoned QR setup');
select is(api.admin_report('users',7,$term$D'Angelo$term$)->>'count','0','Apostrophes are literal search text');
select set_config('request.jwt.claims',jsonb_set(auth.jwt(),'{amr,0,method}','"oauth"')::text,true);
select is(api.admin_report('users')->>'access','ok','First-party OAuth login allowed');
select set_config('request.jwt.claims',jsonb_set(auth.jwt(),'{amr,0,method}','"recovery"')::text,true);
select is(api.admin_report('users'),'{"access":"signin"}'::jsonb,'Recovery session excluded');
select set_config('request.jwt.claims',jsonb_set(auth.jwt(),'{amr,0,method}','"password"')::text,true);
reset role;
update auth.sessions set not_after=now()-interval '1 second' where user_id=auth.uid();
select is(api.admin_report('users')->>'access','denied','Expired session denied');
update auth.sessions set not_after=null where user_id=auth.uid();
update auth.users set banned_until=now()+interval '1 day' where id=auth.uid();
select is(api.admin_report('users')->>'access','denied','Banned user denied');
update auth.users set banned_until=null where id=auth.uid();
update auth.mfa_factors set status='verified' where user_id=auth.uid();
select is(api.admin_report('users')->>'access','ok','Existing TOTP enrollment does not require an extra code');
update private.admins set factor_id='d1111111-1111-4111-8111-111111111111' where user_id=auth.uid();
set local role authenticated;
select is(api.admin_report('check')->>'access','ok','Previously pinned admin can enter after password login');
select is(api.admin_report('users',7,'admin-test@example.invalid')#>>'{rows,0,name}','Test User','Previously pinned admin can read reports');
select set_config('request.jwt.claims',jsonb_set(auth.jwt(),'{amr,0,method}','"oauth"')::text,true);
select is(api.admin_report('overview')->>'access','ok','Previously pinned admin can use Google login');
select set_config('request.jwt.claims',jsonb_set(auth.jwt(),'{client_id}','"external"')::text,true);
select is(api.admin_report('users')->>'access','denied','Third-party client session is denied');
select set_config('request.jwt.claims',(auth.jwt()-'client_id')::text,true);
reset role;
update auth.sessions set aal='aal2' where user_id=auth.uid();
select set_config('request.jwt.claims',jsonb_set(auth.jwt(),'{aal}','"aal2"')::text,true);
select is(api.admin_report('users')->>'access','ok','Existing elevated session still works');

insert into private.product_days(day,user_id) values
 ((now() at time zone 'Europe/Istanbul')::date-8,auth.uid()),
 ((now() at time zone 'Europe/Istanbul')::date-9,'b1111111-1111-4111-8111-111111111111');
update private.activity_start set started=(now() at time zone 'Europe/Istanbul')::date-15;
set local role authenticated;
insert into public.boards(user_id,name) values(auth.uid(),'Must never appear in a report');
select is(api.admin_report('overview',7)->>'retained','1','Returning account counted once');
select is(api.admin_report('overview',7)->>'previous','2','Both previous accounts counted');
select is(api.admin_report('overview',7)->>'complete','true','7 day comparison has coverage');
select is(api.admin_report('overview',30)->>'complete','false','30 day comparison lacks coverage');
select is(api.admin_report('overview',7)->>'converted','1','One conversion per signup');
select is(api.admin_report('overview',7)->>'visitors','1','One landing visitor');
select is(api.admin_report('overview',7)#>>'{daily,6,boards}','1','Board creation tracked');
select is(api.admin_report('users',7,'admin-test@example.invalid')#>>'{rows,0,name}','Test User','Search by email returns profile');
select is(api.admin_report('users',7,'admin-test@example.invalid',1)->'rows','[]'::jsonb,'Pagination applied');
select is(api.admin_report('users',7,'%')->>'count','0','Literal search');
select throws_ok($$select api.admin_report('overview',365)$$,'22023',null,'Unsupported period rejected');
select throws_ok($$select api.admin_report('users',7,'',-1)$$,'22023',null,'Negative page rejected');
reset role;
select ok(exists(select from private.admin_reads where actor=auth.uid() and report='users'),'Directory reads audited');
delete from auth.sessions where user_id=auth.uid();
select is(api.admin_report('users'), '{"access":"denied"}'::jsonb,'Signed-out session denied');
delete from auth.users where id=auth.uid();
select is((select count(*)::int from private.conversions where user_id=auth.uid()),0,'Account deletion removes link');
select * from finish();
rollback;
