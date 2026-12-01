begin;

select plan(20);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'synthetic-a@example.test', 'not-a-real-password', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'synthetic-b@example.test', 'not-a-real-password', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'synthetic-c@example.test', 'not-a-real-password', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now());

select is(
  (select count(*)::integer from public.profiles where id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')),
  2,
  'the auth trigger creates profiles for synthetic users'
);

select is(
  (select count(*)::integer from public.user_settings where user_id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')),
  2,
  'the auth trigger creates settings for synthetic users'
);

select is(
  (select timezone from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'UTC',
  'profiles use a neutral UTC default'
);

select is(
  (select weight_unit from public.user_settings where user_id = '11111111-1111-1111-1111-111111111111'),
  'kg',
  'settings use metric defaults'
);

delete from public.user_settings where user_id = '33333333-3333-3333-3333-333333333333';
delete from public.profiles where id = '33333333-3333-3333-3333-333333333333';

set local role authenticated;
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';

select lives_ok(
  $$insert into public.profiles (id, locale, timezone) values ('33333333-3333-3333-3333-333333333333', 'de', 'Europe/Berlin')$$,
  'a user can create the missing own profile'
);

select lives_ok(
  $$insert into public.user_settings (user_id) values ('33333333-3333-3333-3333-333333333333')$$,
  'a user can create the missing own settings'
);

set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

select is(
  (select count(*)::integer from public.profiles),
  1,
  'user A can select only the own profile'
);

select is(
  (select count(*)::integer from public.user_settings),
  1,
  'user A can select only the own settings'
);

select lives_ok(
  $$update public.profiles set timezone = 'Europe/Berlin' where id = '11111111-1111-1111-1111-111111111111'$$,
  'user A can update the own profile'
);

select lives_ok(
  $$update public.user_settings set distance_unit = 'mi' where user_id = '11111111-1111-1111-1111-111111111111'$$,
  'user A can update the own settings'
);

select is(
  (select distance_unit from public.user_settings where user_id = '11111111-1111-1111-1111-111111111111'),
  'mi',
  'the permitted own settings update is retained'
);

select throws_ok(
  $$insert into public.user_settings (user_id) values ('22222222-2222-2222-2222-222222222222')$$,
  '42501',
  null,
  'user A cannot insert settings for user B'
);

select throws_ok(
  $$update public.user_settings set user_id = '22222222-2222-2222-2222-222222222222' where user_id = '11111111-1111-1111-1111-111111111111'$$,
  '42501',
  null,
  'user A cannot reassign the own settings to user B'
);

select is_empty(
  $$update public.profiles set locale = 'en' where id = '22222222-2222-2222-2222-222222222222' returning id$$,
  'user A cannot update user B profile'
);

select is_empty(
  $$update public.user_settings set energy_unit = 'kJ' where user_id = '22222222-2222-2222-2222-222222222222' returning user_id$$,
  'user A cannot update user B settings'
);

select throws_ok(
  $$update public.user_settings set weight_unit = 'stone' where user_id = '11111111-1111-1111-1111-111111111111'$$,
  '23514',
  null,
  'invalid units fail the database constraint'
);

select throws_ok(
  $$delete from public.profiles where id = '11111111-1111-1111-1111-111111111111'$$,
  '42501',
  null,
  'profiles cannot be deleted by authenticated users'
);

select throws_ok(
  $$delete from public.user_settings where user_id = '11111111-1111-1111-1111-111111111111'$$,
  '42501',
  null,
  'settings cannot be deleted by authenticated users'
);

reset role;
set local role anon;
set local request.jwt.claim.role = 'anon';
set local request.jwt.claim.sub = '';

select throws_ok(
  $$select * from public.profiles$$,
  '42501',
  null,
  'anonymous users cannot select profiles'
);

select throws_ok(
  $$insert into public.user_settings (user_id) values ('11111111-1111-1111-1111-111111111111')$$,
  '42501',
  null,
  'anonymous users cannot insert settings'
);

select * from finish();
rollback;
