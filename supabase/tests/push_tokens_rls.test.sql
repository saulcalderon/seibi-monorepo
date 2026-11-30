-- SEI-47 push_tokens: RLS, register_push_token, account deletion. Run: supabase test db
begin;
select plan(13);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'owner@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'other@example.com');

set local role anon;
select throws_ok($$select * from push_tokens$$, '42501', null, 'anon cannot read push tokens');
select throws_ok(
  $$select register_push_token('ExponentPushToken[anon]', 'ios')$$,
  '42501', null, 'anon cannot register a push token'
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

select lives_ok(
  $$select register_push_token('ExponentPushToken[phone-1]', 'ios', 'iPhone de Ana')$$,
  'the owner registers this phone'
);
select results_eq(
  $$select token || ' ' || platform || ' ' || user_id::text from push_tokens$$,
  array['ExponentPushToken[phone-1] ios 11111111-1111-1111-1111-111111111111'],
  'the owner reads their phone, under their account'
);
select lives_ok(
  $$select register_push_token('ExponentPushToken[phone-1]', 'ios', 'iPhone de Ana')$$,
  'registering the same phone again does not fail'
);
select results_eq($$select count(*)::int from push_tokens$$, array[1], 'a phone has one row');
select throws_ok(
  $$select register_push_token('not-a-token', 'ios')$$,
  '23514', null, 'only Expo push tokens are accepted'
);
select throws_ok(
  $$insert into push_tokens (user_id, token, platform)
    values ('22222222-2222-2222-2222-222222222222', 'ExponentPushToken[x]', 'ios')$$,
  '42501', null, 'the owner cannot register a phone for another account'
);

-- The phone is signed into another account without the first signing out.
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select lives_ok(
  $$select register_push_token('ExponentPushToken[phone-1]', 'ios', 'iPhone')$$,
  'another account signs in on the same phone'
);
select results_eq(
  $$select user_id::text from push_tokens$$,
  array['22222222-2222-2222-2222-222222222222'],
  'the phone moves to the account signed in on it now'
);

set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select is_empty($$select * from push_tokens$$, 'the first account no longer sees the phone');
select is_empty($$delete from push_tokens returning id$$, 'nor can it delete it');

reset role;
delete from auth.users where id = '22222222-2222-2222-2222-222222222222';
select is_empty($$select * from push_tokens$$, 'deleting an account removes its phones');

select * from finish();
rollback;
