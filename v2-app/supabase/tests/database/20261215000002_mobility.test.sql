begin;
select no_plan();
select ok(not has_table_privilege('anon',oid,'select,insert,update,delete,truncate,references,trigger') and
 not has_any_column_privilege('anon',oid,'insert,select') and
 not has_table_privilege('authenticated',oid,'insert,update,delete,truncate,references,trigger') and
 not has_column_privilege('authenticated',oid,'user_id','insert') and relrowsecurity and
 exists(select from pg_policy where polrelid=c.oid and not polpermissive and polname='health_mfa'),relname||' protected')
 from pg_class c where relnamespace='public'::regnamespace and relname in ('mobility_sessions','mobility_programs','mobility_exercises');
select ok(not has_function_privilege('anon','public.mobility_snapshot(date,date)','execute') and not has_function_privilege('authenticated','public.check_mobility()','execute'),'restricted execution');
insert into auth.users(id) values ('de000001-0000-4000-8000-000000000085'),('de000001-0000-4000-8000-000000000086');
set local role anon;
select throws_ok($$select public.mobility_snapshot()$$,'42501',null,'anonymous denied');
set local role authenticated;
set local request.jwt.claim.sub='de000001-0000-4000-8000-000000000085';
update public.profiles set timezone='UTC';
insert into public.mobility_exercises(id,revision,name,category,region,instruction) values(auth.uid(),1,'Synthetic','Mobilität','Arme','Test');
select throws_ok($$insert into public.mobility_programs(id,revision,name,weekdays,steps) values(auth.uid(),1,'Test','{1}','[{"exercise":"chin","seconds":0,"reps":1}]')$$,'23514',null,'invalid duration');
insert into public.mobility_programs(id,revision,name,weekdays,steps) values(auth.uid(),1,'Test','{1,2}','[{"exercise":"de000001-0000-4000-8000-000000000085","seconds":30,"reps":1}]');
insert into public.mobility_sessions(id,revision,program_id,program_revision,local_date,seconds) values(auth.uid(),1,auth.uid(),1,current_date,30);
select throws_ok($$insert into public.mobility_sessions(id,revision,program_id,program_revision,local_date,seconds) values(auth.uid(),1,auth.uid(),1,current_date,30)$$,'40001',null,'repeat blocked');
select throws_ok($$insert into public.mobility_sessions(id,revision,program_id,program_revision,local_date,seconds) values(auth.uid(),2,auth.uid(),1,current_date+1,30)$$,'22023',null,'future blocked');
select throws_ok($$insert into public.mobility_sessions(id,revision,program_id,program_revision,local_date,seconds,skipped) values(auth.uid(),2,auth.uid(),1,current_date,30,'{0}')$$,'23514',null,'all skipped blocked');
insert into public.mobility_sessions(id,revision,program_id,program_revision,local_date,seconds) values(auth.uid(),2,auth.uid(),1,current_date-1,15);
select is(public.mobility_snapshot(current_date,current_date)->'sessions','[]'::jsonb,'moved out');
select is(public.mobility_snapshot()#>>'{sessions,0,seconds}','15','corrected');
set local request.jwt.claim.sub='de000001-0000-4000-8000-000000000086';
select is(public.mobility_snapshot(),'{"programs":[],"sessions":[],"exercises":[]}'::jsonb,'isolated');
select throws_ok($$insert into public.mobility_sessions(id,revision,program_id,program_revision,local_date,seconds) values(auth.uid(),1,'de000001-0000-4000-8000-000000000085',1,current_date-1,30)$$,'23514',null,'no foreign program');
select throws_ok($$insert into public.mobility_programs(id,revision,name,weekdays,steps) values(auth.uid(),1,'Test','{1}','[{"exercise":"de000001-0000-4000-8000-000000000085","seconds":30,"reps":1}]')$$,'23514',null,'no foreign exercise');
set local request.jwt.claim.sub='de000001-0000-4000-8000-000000000085';
insert into public.mobility_sessions(id,revision,program_id,program_revision,local_date,seconds,deleted) values(auth.uid(),3,auth.uid(),1,current_date-1,15,true);
select is(public.mobility_snapshot()->'sessions','[]'::jsonb,'removed');
select is(public.mobility_snapshot()#>>'{programs,0,name}','Test','program preserved');
select * from finish();
rollback;
