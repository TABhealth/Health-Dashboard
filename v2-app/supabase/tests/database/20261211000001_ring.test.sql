begin;
select no_plan();
select ok(not has_function_privilege('anon','public.save_apple_targets(integer,integer,integer,integer,integer,integer,integer)','execute'),'anonymous targets denied');
select ok(not has_table_privilege('anon','public.apple_ring_history','select,insert,update,delete,truncate'),'no anonymous access');
select ok(not has_table_privilege('authenticated','public.apple_ring_history','insert,update,delete,truncate,trigger,references'),'no direct history writes');
select ok(not has_any_column_privilege('authenticated','public.apple_health_goals','update,insert'),'no direct target writes');
select ok((select relrowsecurity from pg_class where oid='public.apple_ring_history'::regclass),'history RLS');
select * from finish();
rollback;
