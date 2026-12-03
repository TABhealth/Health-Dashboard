-- A successful later delta must not hide previously unresolved import records.
do $$ begin execute format('grant health_os_import_rpc to %I',current_user); end $$;
create or replace function public.health_os_v2_import_status()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('provider',c.provider,'environment',c.environment,'enabled',c.enabled,'last_success_at',c.last_success_at,
 'state',case when j.state='succeeded' and r.n>0 then 'review' else j.state end,
 'imported_count',j.imported_count,'review_count',r.n,'error_code',j.error_code)),'[]'::jsonb)
 from imports_private.connections c
 left join lateral(select * from imports_private.jobs where connection_id=c.id order by created_at desc,id desc limit 1) j on true
 cross join lateral(select count(*) n from imports_private.records where connection_id=c.id and cardinality(issues)>0) r
 where c.user_id=public.health_os_v2_routine_caller_id()
$$;
do $$ begin execute format('revoke health_os_import_rpc from %I',current_user); end $$;
revoke all on function public.health_os_v2_import_status() from public,anon,service_role;
grant execute on function public.health_os_v2_import_status() to authenticated;
