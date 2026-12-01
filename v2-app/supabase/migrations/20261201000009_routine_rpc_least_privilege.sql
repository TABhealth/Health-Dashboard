-- The RPC owner cannot log in, bypass RLS, or be selected by application roles.
create role health_os_routine_rpc nologin noinherit nobypassrls;
grant usage on schema public, auth to health_os_routine_rpc;
grant execute on function auth.uid() to health_os_routine_rpc;
grant execute on function public.health_os_v2_is_valid_timezone(text) to health_os_routine_rpc;
grant select on public.routine_definitions, public.routine_versions, public.routine_instances,
  public.routine_tasks, public.routine_status_events, public.routine_exceptions to health_os_routine_rpc;
grant update on public.routine_definitions to health_os_routine_rpc; -- SELECT FOR UPDATE only in RPCs
grant insert on public.routine_instances, public.routine_status_events to health_os_routine_rpc;

create policy rpc_select on public.routine_definitions for select to health_os_routine_rpc using (user_id = auth.uid());
create policy rpc_lock on public.routine_definitions for update to health_os_routine_rpc using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy rpc_select on public.routine_versions for select to health_os_routine_rpc using (user_id = auth.uid());
create policy rpc_select on public.routine_instances for select to health_os_routine_rpc using (user_id = auth.uid());
create policy rpc_insert on public.routine_instances for insert to health_os_routine_rpc with check (user_id = auth.uid());
create policy rpc_select on public.routine_tasks for select to health_os_routine_rpc using (user_id = auth.uid());
create policy rpc_select on public.routine_status_events for select to health_os_routine_rpc using (user_id = auth.uid());
create policy rpc_insert on public.routine_status_events for insert to health_os_routine_rpc with check (user_id = auth.uid());
create policy rpc_select on public.routine_exceptions for select to health_os_routine_rpc using (user_id = auth.uid());

-- ALTER OWNER requires CREATE in the containing schema; revoke it immediately afterwards.
grant create on schema public to health_os_routine_rpc;
do $$ begin execute format('grant health_os_routine_rpc to %I', current_user); end $$;
alter function public.health_os_v2_materialize_routine(uuid,uuid,date,text,smallint) owner to health_os_routine_rpc;
alter function public.health_os_v2_change_routine_status(uuid,uuid,text,date,integer,uuid) owner to health_os_routine_rpc;
do $$ begin execute format('revoke health_os_routine_rpc from %I', current_user); end $$;
revoke create on schema public from health_os_routine_rpc;
