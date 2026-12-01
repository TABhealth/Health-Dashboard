-- Supabase may grant function execution to service_role via default privileges.
revoke execute on function public.health_os_v2_save_settings(text, text, text, text, text, text, smallint) from service_role;
