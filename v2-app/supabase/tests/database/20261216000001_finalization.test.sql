begin;
select no_plan();
select ok(relrowsecurity and not has_any_column_privilege('anon',oid,'select,insert,update')
 and not has_table_privilege('authenticated',oid,'update,delete,truncate,references,trigger')
 and exists(select from pg_policy where polrelid=c.oid and not polpermissive and polname='health_mfa'),relname||' protected')
 from pg_class c where relnamespace='public'::regnamespace and relname in ('dashboard_layouts','measurement_adjustments','goal_changes');
insert into auth.users(id) values ('de000001-0000-4000-8000-000000000095'),('de000001-0000-4000-8000-000000000096');
set local role anon;
select throws_ok($$select * from public.measurement_adjustments$$,'42501',null,'anonymous denied');
set local role authenticated;
set local request.jwt.claim.sub='de000001-0000-4000-8000-000000000095';
insert into public.dashboard_layouts(revision,sections,metrics,hidden) values(1,'{metrics,routines,body,activity,nutrition,strength,sync}','{weight,sleep,resting-heart-rate,hrv,steps,energy,distance,vo2}','{}');
update public.dashboard_layouts set revision=2,hidden='{weight}';
select throws_ok($$update public.dashboard_layouts set revision=2$$,'40001',null,'stale layout');
select throws_ok($$update public.dashboard_layouts set revision=3,metrics='{weight}'$$,'23514',null,'invalid layout');
insert into public.measurement_adjustments(domain,local_date,item,revision,original,replacement) values('apple',current_date,'synthetic',1,'42','43');
select throws_ok($$insert into public.measurement_adjustments(domain,local_date,item,revision,original,replacement) values('apple',current_date,'synthetic',1,'42','44')$$,'40001',null,'concurrent');
select throws_ok($$update public.measurement_adjustments set original='99'$$,'42501',null,'append only');
select throws_ok($$insert into public.goal_changes(user_id,area,current_values) values(auth.uid(),'strength_goals','{}')$$,'42501',null,'forgery denied');
insert into public.nutrition_goals(ml) values(1800);
update public.nutrition_goals set ml=1900;
select is((select previous->>'ml' from public.goal_changes where area='nutrition_goals' order by changed_at desc limit 1),'1800','previous target');
set local request.jwt.claim.sub='de000001-0000-4000-8000-000000000096';
select is((select count(*) from public.goal_changes),0::bigint,'foreign goals');
select is((select count(*) from public.measurement_adjustments),0::bigint,'foreign corrections');
update public.dashboard_layouts set revision=3;
select is((select count(*) from public.dashboard_layouts),0::bigint,'foreign layout');
set local request.jwt.claim.sub='de000001-0000-4000-8000-000000000095';
select is((select revision from public.dashboard_layouts),2,'unchanged');
update public.dashboard_layouts set revision=3, sections=array_prepend('supplements',sections),hidden='{weight,supplements}';
select is((select sections[1] from public.dashboard_layouts),'supplements','supplements independently movable');
select throws_ok($$update public.dashboard_layouts set revision=4,sections=array_append(sections,'supplements')$$,'23514',null,'duplicate section');
select throws_ok($$update public.dashboard_layouts set revision=4,hidden=sections$$,'23514',null,'empty dashboard');
select * from finish();
rollback;
