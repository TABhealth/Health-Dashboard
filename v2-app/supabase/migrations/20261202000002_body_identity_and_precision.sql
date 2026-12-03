-- Local regression exposed Auth's managed ACL reset on schema auth.
-- Reuse the existing identity-only auth.uid() wrapper, not wider Auth privileges.
grant execute on function public.health_os_v2_routine_caller_id() to health_os_body_rpc;
do $$ declare t text; begin
 foreach t in array array['body_measurement_versions','body_measurement_values','body_setting_versions'] loop
  execute format('alter policy body_owner_read on public.%I to authenticated',t);
  execute format('create policy body_rpc_read on public.%I for select to health_os_body_rpc using (user_id=(select public.health_os_v2_routine_caller_id()))',t);
  execute format('alter policy body_rpc_insert on public.%I with check (user_id=(select public.health_os_v2_routine_caller_id()))',t);
 end loop;
end $$;

do $$ begin execute format('grant health_os_body_rpc to %I',current_user); end $$;
do $$ declare definition text; begin
 select pg_get_functiondef('public.health_os_v2_save_body_measurement(uuid,integer,uuid,timestamptz,text,text,jsonb,boolean)'::regprocedure) into definition;
 definition:=replace(definition,'auth.uid()','public.health_os_v2_routine_caller_id()');
 definition:=replace(definition,'or item.value>definition.maximum','or item.value<>round(item.value,4) or item.value>definition.maximum');
 execute definition;
 select pg_get_functiondef('public.health_os_v2_save_body_settings(integer,uuid,numeric,timestamptz,numeric,date,date,numeric)'::regprocedure) into definition;
 definition:=replace(definition,'auth.uid()','public.health_os_v2_routine_caller_id()');
 definition:=replace(definition,'or p_height_valid_from>now()',
  'or p_height_cm<>round(p_height_cm,2) or p_target_weight_kg<>round(p_target_weight_kg,4) or p_baseline_weight_kg<>round(p_baseline_weight_kg,4) or p_height_valid_from>now()');
 execute definition;
end $$;
do $$ begin execute format('revoke health_os_body_rpc from %I',current_user); end $$;
-- No existing routine function, routine table or routine policy is changed.
