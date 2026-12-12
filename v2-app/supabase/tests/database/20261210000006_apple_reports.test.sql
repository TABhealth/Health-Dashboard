begin;
select no_plan();
select ok(not has_function_privilege('anon','public.apple_health_report(date,date)','execute'),'anonymous report denied');
select ok(not has_function_privilege('anon','public.save_apple_goals(integer,integer,integer,integer)','execute'),'anonymous goals denied');
select ok(not has_table_privilege('authenticated','public.apple_health_goals','update,insert,delete,truncate'),'no direct goal writes');
select ok((select relrowsecurity from pg_class where oid='public.apple_health_goals'::regclass),'goals enforce RLS');
select * from finish();
rollback;
