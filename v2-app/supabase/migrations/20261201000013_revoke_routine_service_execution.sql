-- Revoke as function owner: inherited Supabase grantors cannot remove its ACLs.
do $$ begin execute format('grant health_os_routine_rpc to %I', current_user); end $$;
set local role health_os_routine_rpc;
revoke all on function public.health_os_v2_materialize_routine(uuid,uuid,date,text,smallint) from service_role;
revoke all on function public.health_os_v2_change_routine_status(uuid,uuid,text,date,integer,uuid) from service_role;
reset role;
do $$ begin execute format('revoke health_os_routine_rpc from %I', current_user); end $$;
