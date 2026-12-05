-- Metadata only, run with --read-only and explicit approved V2 project.
select jsonb_build_object(
 'migration_count',(select count(*) from supabase_migrations.schema_migrations),
 'body_tables',(select jsonb_agg(jsonb_build_object('name',c.relname,'rls',c.relrowsecurity,'owner',pg_get_userbyid(c.relowner))) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname like 'body_%' and c.relkind='r'),
 'private_tables',(select jsonb_agg(jsonb_build_object('name',c.relname,'rls',c.relrowsecurity)) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='imports_private' and c.relkind='r'),
 'roles',(select jsonb_agg(jsonb_build_object('name',rolname,'login',rolcanlogin,'bypass',rolbypassrls,'super',rolsuper)) from pg_roles where rolname in ('health_os_body_rpc','health_os_import_rpc','health_os_oauth_rpc')),
 'dangerous_table_rights',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join unnest(array['anon','authenticated'])r cross join unnest(array['TRUNCATE','DELETE','REFERENCES','TRIGGER','MAINTAIN'])p where n.nspname in ('public','imports_private') and c.relkind='r' and has_table_privilege(r,c.oid,p)),
 'private_schema_api_access',(select count(*) from unnest(array['anon','authenticated','service_role'])r where has_schema_privilege(r,'imports_private','USAGE')),
 'private_table_api_access',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join unnest(array['anon','authenticated','service_role'])r cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'])p where n.nspname='imports_private' and c.relkind='r' and has_table_privilege(r,c.oid,p)),
 'oauth_api_execute',(select count(*) from pg_proc f join pg_namespace n on n.oid=f.pronamespace cross join unnest(array['anon','authenticated'])r where n.nspname='public' and f.proname in ('health_os_v2_oauth','health_os_v2_demo_oauth') and has_function_privilege(r,f.oid,'EXECUTE')),
 'oauth_service_execute',(select count(*) from pg_proc f join pg_namespace n on n.oid=f.pronamespace where n.nspname='public' and f.proname in ('health_os_v2_oauth','health_os_v2_demo_oauth') and has_function_privilege('service_role',f.oid,'EXECUTE')),
 'buckets',(select jsonb_agg(jsonb_build_object('id',id,'public',public,'size',file_size_limit,'mime',allowed_mime_types)) from storage.buckets),
 'storage_policies',(select jsonb_agg(jsonb_build_object('name',policyname,'roles',roles,'cmd',cmd,'using',qual,'check',with_check)) from pg_policies where schemaname='storage' and tablename='objects'),
 'import_connections',(select count(*) from imports_private.connections),
 'oauth_attempts',(select count(*) from imports_private.oauth_attempts),
 'tokens',(select count(*) from imports_private.credentials),
 'jobs',(select count(*) from imports_private.jobs),
 'cron_installed',to_regclass('cron.job') is not null
) as review;
