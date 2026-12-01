begin;
select plan(4);
select ok(not has_function_privilege('anon','public.health_os_v2_plan_snapshot(date,date)','EXECUTE'),'anonymous plan denied');
select ok(not has_function_privilege('anon','public.health_os_v2_record_weekly_completion(uuid,date,uuid)','EXECUTE'),'anonymous completion denied');
select ok(not has_function_privilege('service_role','public.health_os_v2_record_weekly_completion(uuid,date,uuid)','EXECUTE'),'completion does not grant service execution');
select ok(has_function_privilege('authenticated','public.health_os_v2_plan_snapshot(date,date)','EXECUTE'),'authenticated plan available');
select * from finish();
rollback;
