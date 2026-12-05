-- Correct the ownership/ACL sequence discovered by effective-permission tests.
-- The membership must remain until ALL owner-authorized ACL operations have finished.
do $$ begin
 execute format('grant health_os_oauth_rpc to %I',current_user);
 revoke all on function public.health_os_v2_oauth(text,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
 grant execute on function public.health_os_v2_oauth(text,uuid,uuid,jsonb) to service_role;
 execute format('revoke health_os_oauth_rpc from %I',current_user);
 if has_function_privilege('anon','public.health_os_v2_oauth(text,uuid,uuid,jsonb)','execute')
 or has_function_privilege('authenticated','public.health_os_v2_oauth(text,uuid,uuid,jsonb)','execute')
 or not has_function_privilege('service_role','public.health_os_v2_oauth(text,uuid,uuid,jsonb)','execute') then
  raise exception 'Unexpected effective OAuth execution privilege';
 end if;
end $$;
