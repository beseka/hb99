-- pgTAP test suite: tenant isolation (RLS), plan quotas, domain rules, LWW sync

begin;
select plan(25);

-- ---------------------------------------------------------------------------
-- Setup two isolated test users via auth.users
-- ---------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
values
  (
    '11111111-1111-1111-1111-111111111111',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'alice@example.com',
    crypt('password123', gen_salt('bf')),
    now(),
    '{"full_name": "Alice Yılmaz"}'::jsonb,
    now(),
    now()
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'bob@example.com',
    crypt('password123', gen_salt('bf')),
    now(),
    '{"full_name": "Bob Kaya"}'::jsonb,
    now(),
    now()
  );

-- 1-3: Bootstrap trigger created profiles, free plans, and reminder settings
select is(
  (select display_name from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'Alice Yılmaz',
  'Bootstrap trigger creates profile with full_name'
);

select is(
  (select plan_id from public.user_plans where user_id = '11111111-1111-1111-1111-111111111111'),
  'free',
  'Bootstrap trigger assigns free plan'
);

select ok(
  exists (select 1 from public.reminder_settings where user_id = '11111111-1111-1111-1111-111111111111'),
  'Bootstrap trigger creates reminder_settings'
);

-- ---------------------------------------------------------------------------
-- Test anon isolation
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claim.role', 'anon', true);

select ok(
  (select count(*) from public.plans) >= 2,
  'anon can read public plan catalog'
);

select is(
  (select count(*)::int from public.profiles),
  0,
  'anon cannot read profiles'
);

select throws_ok(
  $$ select api.get_board() $$,
  '42501',
  null,
  'anon cannot invoke api.get_board'
);

-- ---------------------------------------------------------------------------
-- Act as Alice
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

-- Create Alice's first board atomically via api.create_board
select ok(
  (
    select (api.create_board(
      jsonb_build_object(
        'id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        'name', 'Yarı Maraton',
        'start', '2026-12-01',
        'end', '2026-12-31',
        'branches', jsonb_build_array(
          jsonb_build_object(
            'id', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
            'name', 'Dayanıklılık',
            'actions', jsonb_build_array(
              jsonb_build_object(
                'id', 'cccccccc-cccc-cccc-cccc-cccccccccccc',
                'name', '30 dk koşu',
                'mode', 'count',
                'repeats', 2,
                'weekdays', '[]'::jsonb
              )
            )
          )
        )
      ),
      false
    )) ->> 'name' = 'Yarı Maraton'
  ),
  'Alice creates board atomically via api.create_board'
);

select is(
  (select count(*)::int from public.branches where board_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  8,
  'api.create_board creates all 8 branches'
);

select is(
  (select count(*)::int from public.actions where board_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  64,
  'api.create_board creates all 64 actions'
);

-- Free plan limit: second active board fails without replace_existing
select throws_ok(
  $$ select api.create_board('{"name": "İkinci Pano"}'::jsonb, false) $$,
  'P0001',
  null,
  'Free plan blocks second active board'
);

-- Alice cannot self-upgrade her plan
with upd as (
  update public.user_plans set plan_id = 'pro'
  where user_id = '11111111-1111-1111-1111-111111111111'
  returning 1
)
select is(
  (select count(*)::int from upd),
  0,
  'Authenticated user cannot update own user_plans'
);

-- Server-side domain rules on api.set_log
select is(
  (api.set_log('cccccccc-cccc-cccc-cccc-cccccccccccc', '2026-12-30', true, '2026-12-29T10:00:00Z', '2026-12-29')) ->> 'status',
  'rejected',
  'api.set_log rejects future dates'
);

select is(
  (api.set_log('cccccccc-cccc-cccc-cccc-cccccccccccc', '2026-12-28', true, '2026-12-29T10:00:00Z', '2026-12-29')) ->> 'status',
  'applied',
  'api.set_log accepts valid completion'
);

-- LWW: stale timestamp is ignored
select is(
  (api.set_log('cccccccc-cccc-cccc-cccc-cccccccccccc', '2026-12-28', false, '2026-12-29T09:00:00Z', '2026-12-29')) ->> 'status',
  'stale',
  'api.set_log ignores stale client_updated_at'
);

-- LWW: newer timestamp wins
select is(
  (api.set_log('cccccccc-cccc-cccc-cccc-cccccccccccc', '2026-12-28', false, '2026-12-29T11:00:00Z', '2026-12-29')) ->> 'status',
  'applied',
  'api.set_log applies newer client_updated_at'
);

-- Batch push_changes handles valid + invalid item without aborting batch
select is(
  (
    select jsonb_agg(r ->> 'status')
    from jsonb_array_elements(
      (
        api.push_changes(
          jsonb_build_array(
            jsonb_build_object(
              'change_id', 'c1',
              'entity', 'branch',
              'id', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
              'client_updated_at', now() + interval '1 minute',
              'data', jsonb_build_object('name', 'Koşu ve Dayanıklılık')
            ),
            jsonb_build_object(
              'change_id', 'c2',
              'entity', 'profile',
              'client_updated_at', now() + interval '1 minute',
              'data', jsonb_build_object('timezone', 'Mars/Olympus')
            )
          )
        )
      ) -> 'results'
    ) as r
  ),
  '["applied", "rejected"]'::jsonb,
  'api.push_changes applies valid changes and rejects invalid timezone per item'
);

-- ---------------------------------------------------------------------------
-- Shared periods and weekly caps
select is(
  (api.set_log('cccccccc-cccc-cccc-cccc-cccccccccccc','2026-11-30',true,now(),'2026-12-29'))->>'status',
  'rejected', 'Reject marks before the goal starts'
);
select is(
  api.push_changes('[{"entity":"action","id":"cccccccc-cccc-cccc-cccc-cccccccccccc","data":{"mode":"weekly","repeats":1}}]')->'results'->0->>'status',
  'applied', 'Switch to a flexible weekly plan'
);
select is(
  api.set_log('cccccccc-cccc-cccc-cccc-cccccccccccc','2026-12-21',true,now(),'2026-12-29')->>'status',
  'applied', 'Accept the first weekly mark'
);
select is(
  api.set_log('cccccccc-cccc-cccc-cccc-cccccccccccc','2026-12-22',true,now(),'2026-12-29')->>'status',
  'rejected', 'Prevent exceeding the weekly cap'
);
select is(
  api.get_board()->>'end', '2026-12-31', 'Board period survives action updates'
);

-- Switch to Bob: verify strict tenant isolation
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select is(
  (select count(*)::int from public.boards),
  0,
  'Bob cannot see Alice boards'
);

select is(
  (select count(*)::int from public.actions),
  0,
  'Bob cannot see Alice actions'
);

select is(
  (api.set_log('cccccccc-cccc-cccc-cccc-cccccccccccc', '2026-12-28', true, now(), '2026-12-29')) ->> 'status',
  'rejected',
  'Bob cannot mark Alice action via api.set_log'
);

with upd as (
  update public.branches set name = 'Hacked'
  where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
  returning 1
)
select is(
  (select count(*)::int from upd),
  0,
  'Bob cannot update Alice branch'
);

select * from finish();
rollback;
