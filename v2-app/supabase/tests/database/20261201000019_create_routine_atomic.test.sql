begin;
select plan(5);
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
('11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa','00000000-0000-0000-0000-000000000001','authenticated','authenticated','atomic-routine@example.test','synthetic',now(),'{}','{}',now(),now());
set local role authenticated;
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claim.sub = '11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select throws_ok($$select public.health_os_v2_create_routine('2099-01-01','','Test','daily')$$,'23514',null,'invalid first version rejected');
select is((select count(*)::integer from public.routine_definitions),0,'invalid initial version rolls back definition');
select lives_ok($$select public.health_os_v2_create_routine('2099-01-01','Synthetic','Test','daily')$$,'valid routine created');
select is((select count(*)::integer from public.routine_versions),1,'valid definition has initial version');
select ok(not has_function_privilege('anon','public.health_os_v2_create_routine(date,text,text,text,date,text,integer,text,time,smallint,smallint,smallint[],smallint,smallint)','EXECUTE'),'anonymous creation denied');
select * from finish();
rollback;
