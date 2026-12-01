begin;
select plan(6);
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
('11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa','00000000-0000-0000-0000-000000000001','authenticated','authenticated','integrity@example.test','synthetic',now(),'{}','{}',now(),now());
set local role authenticated;
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claim.sub = '11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
insert into public.routine_definitions(id,user_id) values ('aaaaaaaa-0000-0000-0000-000000000001',auth.uid());
insert into public.routine_versions(id,user_id,routine_id,effective_from,end_date,title,category,recurrence_kind) values ('aaaaaaaa-0000-0000-0000-000000000002',auth.uid(),'aaaaaaaa-0000-0000-0000-000000000001','2098-01-01','2098-01-31','Synthetic','test','daily');
select throws_ok($$insert into public.routine_versions(user_id,routine_id,effective_from,title,category,recurrence_kind) values (auth.uid(),'aaaaaaaa-0000-0000-0000-000000000001','2097-12-01','Synthetic','test','daily')$$,'23514',null,'backdated version rejected');
select throws_ok($$insert into public.routine_versions(user_id,routine_id,effective_from,title,category,recurrence_kind) values (auth.uid(),'aaaaaaaa-0000-0000-0000-000000000001','2098-01-31','Synthetic','test','daily')$$,'23514',null,'overlapping version rejected');
select throws_ok($$select public.health_os_v2_materialize_routine('aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000002','2098-02-01','UTC',1::smallint)$$,'23514',null,'instance after version end rejected');
select lives_ok($$select public.health_os_v2_materialize_routine('aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000002','2098-01-31','UTC',1::smallint)$$,'instance within version accepted');
select lives_ok($$insert into public.routine_versions(id,user_id,routine_id,effective_from,title,category,recurrence_kind) values ('aaaaaaaa-0000-0000-0000-000000000003',auth.uid(),'aaaaaaaa-0000-0000-0000-000000000001','2098-02-01','Synthetic revision','test','daily')$$,'later version accepted');
select throws_ok($$select public.health_os_v2_materialize_routine('aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000002','2098-02-02','UTC',1::smallint)$$,'23514',null,'superseded version rejected');
select * from finish();
rollback;
