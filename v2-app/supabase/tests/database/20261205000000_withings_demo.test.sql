begin;
select no_plan();
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values('eeeeeeee-1111-4111-8111-111111111111','00000000-0000-0000-0000-000000000001','authenticated','authenticated','synthetic-demo-isolation@example.test','synthetic',now(),'{}','{}',now(),now());
select set_config('test.demo_owner','eeeeeeee-1111-4111-8111-111111111111',true);
select set_config('test.demo_session',gen_random_uuid()::text,true);
select ok(not has_function_privilege('authenticated','public.health_os_v2_demo_oauth(text,uuid,uuid,jsonb,text)','execute')
 and not has_function_privilege('anon','public.health_os_v2_demo_oauth(text,uuid,uuid,jsonb,text)','execute')
 and has_function_privilege('service_role','public.health_os_v2_demo_oauth(text,uuid,uuid,jsonb,text)','execute'),'Only server role has effective RPC access');
select ok(not has_function_privilege('service_role','imports_private.oauth_operation(text,uuid,uuid,jsonb,text,text)','execute'),'Server cannot bypass fixed environment wrappers');
set local role service_role;
select lives_ok($$select public.health_os_v2_import_connect_mock(current_setting('test.demo_owner')::uuid,'89123001')$$,'Mock already uses same provider ID');
select set_config('test.demo_attempt',(public.health_os_v2_demo_oauth('start',current_setting('test.demo_owner')::uuid,current_setting('test.demo_session')::uuid,jsonb_build_object('handoff_hash',repeat('a',64)),repeat('1',64))->>'id'),true);
select throws_ok($$select public.health_os_v2_oauth('lookup',current_setting('test.demo_owner')::uuid,current_setting('test.demo_session')::uuid,jsonb_build_object('handoff_hash',repeat('a',64)))$$,'22023',null,'Mock cannot consume demo proof');
select throws_ok($$select public.health_os_v2_demo_oauth('lookup',current_setting('test.demo_owner')::uuid,current_setting('test.demo_session')::uuid,jsonb_build_object('handoff_hash',repeat('a',64)),repeat('2',64))$$,'22023',null,'Different registration cannot read proof');
select lives_ok($$select public.health_os_v2_demo_oauth('handoff',current_setting('test.demo_owner')::uuid,current_setting('test.demo_session')::uuid,jsonb_build_object('id',current_setting('test.demo_attempt'),'handoff_hash',repeat('a',64),'state_hash',repeat('b',64),'browser_hash',repeat('c',64)),repeat('1',64))$$,'Demo handoff accepted');
select lives_ok($$select public.health_os_v2_demo_oauth('consume',current_setting('test.demo_owner')::uuid,current_setting('test.demo_session')::uuid,jsonb_build_object('id',current_setting('test.demo_attempt'),'state_hash',repeat('b',64),'browser_hash',repeat('c',64)),repeat('1',64))$$,'Demo proof consumed');
select lives_ok($$select public.health_os_v2_demo_oauth('pending',current_setting('test.demo_owner')::uuid,current_setting('test.demo_session')::uuid,jsonb_build_object('id',current_setting('test.demo_attempt'),'provider_user_id','89123001','ciphertext',repeat('ab',32),'nonce',repeat('cd',12),'key_version','synthetic','expires_at',now()+interval '3 hours'),repeat('1',64))$$,'Envelope stays pending');
select is(public.health_os_v2_demo_oauth('due',current_setting('test.demo_owner')::uuid,current_setting('test.demo_session')::uuid,'{}',repeat('1',64)),'{}'::jsonb,'No import before confirmation');
select lives_ok($$select public.health_os_v2_demo_oauth('complete',current_setting('test.demo_owner')::uuid,current_setting('test.demo_session')::uuid,jsonb_build_object('id',current_setting('test.demo_attempt')),repeat('1',64))$$,'Demo and mock provider identities are separate');
select set_config('test.demo_job',(public.health_os_v2_demo_oauth('due',current_setting('test.demo_owner')::uuid,current_setting('test.demo_session')::uuid,'{}',repeat('1',64))->>'job'),true);
select is(public.health_os_v2_demo_oauth('due',current_setting('test.demo_owner')::uuid,current_setting('test.demo_session')::uuid,'{}',repeat('1',64))->>'job',current_setting('test.demo_job'),'Repeated schedule reuses current job');
select is(public.health_os_v2_demo_oauth('credentials',current_setting('test.demo_owner')::uuid,current_setting('test.demo_session')::uuid,'{}',repeat('2',64)),'{}'::jsonb,'Changed registration cannot read prior credentials');
select set_config('test.demo_lease',gen_random_uuid()::text,true);
select is(public.health_os_v2_import_claim(current_setting('test.demo_job')::uuid,current_setting('test.demo_lease')::uuid)->>'environment','withings-demo','Worker claim is scoped to demo');
reset role;
select ok((select history_end-since_cursor between 7775999 and 7776000 from imports_private.jobs where id=current_setting('test.demo_job')::uuid),'Initial job freezes its 90-day range');
set local role service_role;
select lives_ok($$select public.health_os_v2_import_page(current_setting('test.demo_job')::uuid,current_setting('test.demo_lease')::uuid,0,0,null,floor(extract(epoch from now()))::bigint,
 jsonb_build_array(jsonb_build_object('external_id','100','source_modified',floor(extract(epoch from now()))::bigint,
 'source_created',floor(extract(epoch from now()))::bigint-5,'measured_at',now()-interval '1 minute','timezone','UTC',
 'device','Body Smart','device_id','synthetic','attribution',0,'values',jsonb_build_array(jsonb_build_object('metric_code','weight','value',82,'value_kind','measured')),
 'issues','[]'::jsonb,'disposition','accepted')))$$,'Historical page persists an actual demo measurement');
reset role;
select is((select cursor from imports_private.connections where user_id=current_setting('test.demo_owner')::uuid and environment='withings-demo'),(select history_end from imports_private.jobs where id=current_setting('test.demo_job')::uuid),'History cursor resumes at the fixed history end');
select is((select cursor from imports_private.connections where user_id=current_setting('test.demo_owner')::uuid and environment='mock'),0::bigint,'Mock cursor remains separate');
select is((select external_id from public.body_measurement_versions where user_id=current_setting('test.demo_owner')::uuid),'withings:withings-demo:89123001:100','Stored measurement identity includes the demo environment');
select * from finish();
rollback;
