-- Auth may reset auth-schema ACLs. This wrapper delegates identity lookup only.
create function public.health_os_v2_routine_caller_id() returns uuid
language sql stable security definer set search_path = '' as $$ select auth.uid() $$;
revoke all on function public.health_os_v2_routine_caller_id() from public, anon, authenticated;
grant execute on function public.health_os_v2_routine_caller_id() to health_os_routine_rpc;

alter policy rpc_select on public.routine_definitions using (user_id = public.health_os_v2_routine_caller_id());
alter policy rpc_lock on public.routine_definitions using (user_id = public.health_os_v2_routine_caller_id()) with check (user_id = public.health_os_v2_routine_caller_id());
alter policy rpc_select on public.routine_versions using (user_id = public.health_os_v2_routine_caller_id());
alter policy rpc_select on public.routine_instances using (user_id = public.health_os_v2_routine_caller_id());
alter policy rpc_insert on public.routine_instances with check (user_id = public.health_os_v2_routine_caller_id());
alter policy rpc_select on public.routine_tasks using (user_id = public.health_os_v2_routine_caller_id());
alter policy rpc_select on public.routine_status_events using (user_id = public.health_os_v2_routine_caller_id());
alter policy rpc_insert on public.routine_status_events with check (user_id = public.health_os_v2_routine_caller_id());
alter policy rpc_select on public.routine_exceptions using (user_id = public.health_os_v2_routine_caller_id());

do $$ begin execute format('grant health_os_routine_rpc to %I', current_user); end $$;
do $$
declare definition text;
begin
  select pg_catalog.pg_get_functiondef('public.health_os_v2_materialize_routine(uuid,uuid,date,text,smallint)'::regprocedure) into definition;
  execute replace(definition, 'auth.uid()', 'public.health_os_v2_routine_caller_id()');
  select pg_catalog.pg_get_functiondef('public.health_os_v2_change_routine_status(uuid,uuid,text,date,integer,uuid)'::regprocedure) into definition;
  execute replace(definition, 'auth.uid()', 'public.health_os_v2_routine_caller_id()');
end $$;
do $$ begin execute format('revoke health_os_routine_rpc from %I', current_user); end $$;
