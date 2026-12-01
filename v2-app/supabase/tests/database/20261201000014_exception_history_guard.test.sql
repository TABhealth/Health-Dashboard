begin;
select plan(10);
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
('11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa','00000000-0000-0000-0000-000000000001','authenticated','authenticated','exception-a@example.test','synthetic',now(),'{}','{}',now(),now()),
('22222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb','00000000-0000-0000-0000-000000000001','authenticated','authenticated','exception-b@example.test','synthetic',now(),'{}','{}',now(),now());
set local role authenticated;
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claim.sub = '11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
insert into public.routine_definitions(id,user_id) values ('aaaaaaaa-0000-0000-0000-000000000001',auth.uid()),('aaaaaaaa-0000-0000-0000-000000000002',auth.uid());
insert into public.routine_versions(id,user_id,routine_id,effective_from,title,category,recurrence_kind) values ('aaaaaaaa-0000-0000-0000-000000000003',auth.uid(),'aaaaaaaa-0000-0000-0000-000000000001','2000-01-01','Synthetic','test','daily');
select lives_ok($$select public.health_os_v2_materialize_routine('aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000003','2099-01-02','UTC',1::smallint)$$,'create future instance');
select throws_ok($$insert into public.routine_exceptions(user_id,routine_id,starts_on,ends_on,kind) values(auth.uid(),'aaaaaaaa-0000-0000-0000-000000000001','2099-01-01','2099-01-03','illness')$$,'23514',null,'existing instance cannot be silently reclassified');
select throws_ok($$insert into public.routine_exceptions(user_id,routine_id,starts_on,ends_on,kind) values(auth.uid(),'aaaaaaaa-0000-0000-0000-000000000001','2001-01-01','2001-01-02','illness')$$,'23514',null,'retroactive exception rejected');
select lives_ok($$insert into public.routine_exceptions(user_id,routine_id,starts_on,ends_on,kind) values(auth.uid(),'aaaaaaaa-0000-0000-0000-000000000001','2099-02-01','2099-02-03','illness')$$,'future exception accepted');
select lives_ok($$insert into public.routine_exceptions(user_id,routine_id,starts_on,ends_on,kind) values(auth.uid(),'aaaaaaaa-0000-0000-0000-000000000002','2099-02-01','2099-02-03','holiday')$$,'exception for second routine accepted');
select throws_ok($$insert into public.routine_exceptions(user_id,routine_id,starts_on,ends_on,kind) values(auth.uid(),'aaaaaaaa-0000-0000-0000-000000000001','2099-02-03','2099-02-04','pause')$$,'23514',null,'overlapping exception rejected');
select throws_ok($$update public.routine_exceptions set kind='pause'$$,'42501',null,'direct exception updates denied');
select throws_ok($$delete from public.routine_exceptions$$,'42501',null,'direct exception deletions denied');
select throws_ok($$insert into public.routine_exceptions(user_id,routine_id,starts_on,ends_on,kind,created_at) values(auth.uid(),'aaaaaaaa-0000-0000-0000-000000000001','2099-03-01','2099-03-02','pause','2000-01-01')$$,'42501',null,'created_at cannot be forged');
set local request.jwt.claim.sub = '22222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select is((select count(*)::integer from public.routine_exceptions),0,'other user cannot read exceptions');
select * from finish();
rollback;
