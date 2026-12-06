begin;
select no_plan();
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
values ('adadadad-1111-4111-8111-111111111111','00000000-0000-0000-0000-000000000001','authenticated','authenticated','synthetic-tape-a@example.test','synthetic',now(),'{}','{}'),
       ('adadadad-2222-4222-8222-222222222222','00000000-0000-0000-0000-000000000001','authenticated','authenticated','synthetic-tape-b@example.test','synthetic',now(),'{}','{}');
select ok(not has_table_privilege('anon','public.nutrition_records','select'),'anonymous diary access denied');
select ok(not has_column_privilege('authenticated','public.nutrition_records','user_id','update'),'owner immutable');
set local role authenticated;
set local request.jwt.claim.sub='adadadad-1111-4111-8111-111111111111';
insert into public.nutrition_goals(ml) values(1800);
insert into public.nutrition_records(id,kind,title,category,local_date,timezone,items) values(gen_random_uuid(),'meal','Synthetic','drink',current_date,'UTC','[{"name":"water","quantity":250,"unit":"ml","preparation":"unspecified","kcal":0,"protein":0,"carbs":0,"fat":0,"sugar":0,"fibre":0}]');
select is((select count(*) from public.nutrition_records),1::bigint,'own meal visible');
set local request.jwt.claim.sub='adadadad-2222-4222-8222-222222222222';
select is((select count(*) from public.nutrition_goals),0::bigint,'foreign goals hidden');
select is((select count(*) from public.nutrition_records),0::bigint,'foreign meals hidden');
delete from public.nutrition_records;
set local request.jwt.claim.sub='adadadad-1111-4111-8111-111111111111';
select is((select count(*) from public.nutrition_records),1::bigint,'foreign delete ineffective');
select * from finish();
rollback;
