do $$ declare definition text; begin
 select pg_get_functiondef('public.health_os_v2_plan_snapshot(date,date)'::regprocedure) into definition;
 definition:=replace(definition,'jsonb_typeof(x.value)=''array'' and jsonb_array_length(x.value)>5000','case when jsonb_typeof(x.value)=''array'' then jsonb_array_length(x.value)>5000 else false end');
 execute definition;
end $$;
