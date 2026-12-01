-- Supabase default privileges can also grant execution to service_role.
revoke all on function public.health_os_v2_materialize_routine(uuid,uuid,date,text,smallint) from service_role;
revoke all on function public.health_os_v2_change_routine_status(uuid,uuid,text,date,integer,uuid) from service_role;
revoke all on function public.health_os_v2_routine_caller_id() from service_role;
