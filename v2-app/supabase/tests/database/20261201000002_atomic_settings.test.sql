begin;
select plan(10);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '00000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'atomic-a@example.test', 'synthetic-only', now(), '{}', '{}', now(), now()),
('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '00000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'atomic-b@example.test', 'synthetic-only', now(), '{}', '{}', now(), now());

set local role authenticated;
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

select lives_ok($$select public.health_os_v2_save_settings('en', 'Europe/Berlin', 'lb', 'mi', 'fl_oz', 'kJ', 0::smallint)$$, 'owner saves both records');
select is((select locale from public.profiles), 'en', 'profile changed');
select is((select weight_unit from public.user_settings), 'lb', 'settings changed');
select throws_ok($$select public.health_os_v2_save_settings('invalid', 'UTC', 'kg', 'km', 'ml', 'kcal', 1::smallint)$$, '23514', null, 'invalid profile rejected');
select is((select weight_unit from public.user_settings), 'lb', 'settings unchanged after invalid profile');
select throws_ok($$select public.health_os_v2_save_settings('de', 'UTC', 'invalid', 'km', 'ml', 'kcal', 1::smallint)$$, '23514', null, 'invalid settings rejected');
select is((select locale from public.profiles), 'en', 'profile rolled back after invalid settings');

set local request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select lives_ok($$select public.health_os_v2_save_settings('de', 'UTC', 'kg', 'km', 'ml', 'kcal', 1::smallint)$$, 'user B changes only own records');
reset role;
select is((select locale from public.profiles where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 'en', 'user B cannot modify user A');
set local role anon;
set local request.jwt.claim.role = 'anon';
set local request.jwt.claim.sub = '';
select throws_ok($$select public.health_os_v2_save_settings('de', 'UTC', 'kg', 'km', 'ml', 'kcal', 1::smallint)$$, '42501', null, 'anonymous execution denied');

select * from finish();
rollback;
