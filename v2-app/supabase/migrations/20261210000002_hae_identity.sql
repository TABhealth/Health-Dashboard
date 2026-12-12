grant health_os_hae to postgres;
grant execute on function public.health_os_v2_routine_caller_id() to health_os_hae;
grant create on schema public to health_os_hae;
do $$
declare f regprocedure;
begin
 foreach f in array array['public.hae_issue(text,text,text,integer,text)'::regprocedure,'public.hae_revoke(uuid)'::regprocedure,'public.hae_status()'::regprocedure] loop
 execute replace(pg_get_functiondef(f),'auth.uid()','public.health_os_v2_routine_caller_id()');
 end loop;
end$$;
revoke create on schema public from health_os_hae;
revoke health_os_hae from postgres;
