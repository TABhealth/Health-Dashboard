// Local-only, rollback-only replay. Never accepts a URL or project parameter.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const files = readdirSync('supabase/migrations')
  .filter((x) => x.endsWith('.sql'))
  .sort()
assert.equal(files.length, 75)
const sql = `begin;
do $$begin if exists(select from pg_roles where rolname='health_os_strength_edit') then
 grant health_os_strength_edit to postgres;
end if;end$$;
grant health_os_routine_rpc to postgres;
grant health_os_body_rpc to postgres;
grant health_os_import_rpc to postgres;
grant health_os_oauth_rpc to postgres;
drop policy health_mfa on storage.objects;
drop policy body_photo_read on storage.objects;
drop policy body_photo_upload on storage.objects;
drop policy body_photo_delete on storage.objects;
grant health_os_hae to postgres;
drop schema hae_private cascade;
drop schema imports_private cascade;
drop schema public cascade;
grant hos_routine_manager to postgres;
drop owned by hos_routine_manager;
drop role hos_routine_manager;
drop owned by hos_tracker_writer;
drop role hos_tracker_writer;
do $$begin if exists(select from pg_roles where rolname='health_os_strength_edit') then
 drop owned by health_os_strength_edit;
 drop role health_os_strength_edit;
end if;end$$;
drop owned by health_os_routine_rpc;
drop role health_os_routine_rpc;
drop owned by health_os_hae;
drop role health_os_hae;
drop owned by health_os_body_rpc;
drop role health_os_body_rpc;
drop owned by health_os_import_rpc;
drop role health_os_import_rpc;
drop owned by health_os_oauth_rpc;
drop role health_os_oauth_rpc;
create schema public authorization postgres;
grant usage on schema public to anon,authenticated,service_role;
alter default privileges for role postgres revoke all on tables from public,anon,authenticated,service_role;
alter default privileges for role postgres in schema public revoke all on tables from public,anon,authenticated,service_role;
alter default privileges for role postgres revoke execute on functions from public,anon,authenticated,service_role;
alter default privileges for role postgres in schema public revoke execute on functions from public,anon,authenticated,service_role;
${files
  .map((f) =>
    readFileSync('supabase/migrations/' + f, 'utf8')
      .replace(/^\uFEFF/, '')
      .replaceAll('body-progress-photos', 'body-progress-photos-replay'),
  )
  .join('\n')}
do $$ begin
if has_function_privilege('anon','public.strength_save_plan(text,jsonb,uuid)','EXECUTE')
 or not has_function_privilege('authenticated','public.strength_save_plan(text,jsonb,uuid)','EXECUTE')
 or not has_function_privilege('authenticated','public.health_os_v2_is_valid_timezone(text)','EXECUTE')
 or has_function_privilege('authenticated','public.hae_rejection(text,integer,text)','EXECUTE')
 or has_function_privilege('anon','public.hae_rejection(text,integer,text)','EXECUTE')
 or not has_function_privilege('service_role','public.hae_rejection(text,integer,text)','EXECUTE')
 or has_table_privilege('authenticated','public.profiles','TRUNCATE')
 or has_function_privilege('anon','public.health_os_v2_is_valid_timezone(text)','EXECUTE')
 or has_function_privilege('anon','public.health_os_v2_oauth(text,uuid,uuid,jsonb)','EXECUTE')
 or has_function_privilege('authenticated','public.health_os_v2_oauth(text,uuid,uuid,jsonb)','EXECUTE')
 or not has_function_privilege('service_role','public.health_os_v2_oauth(text,uuid,uuid,jsonb)','EXECUTE') then
 raise exception 'Restricted-default replay failed'; end if;
end $$;
rollback;`
try {
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'supabase_db_v2-app',
      'psql',
      '-X',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'postgres',
      '-d',
      'postgres',
    ],
    { input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] },
  )
  console.log(
    '75 migrations replayed with restrictive defaults; transaction rolled back successfully.',
  )
  const patch = readFileSync(
    'supabase/migrations/20261202000000_explicit_application_permissions.sql',
    'utf8',
  )
  const inheritance = `begin;
create role health_os_qa_inherited nologin;
grant truncate on public.profiles to health_os_qa_inherited;
grant health_os_qa_inherited to authenticated;
do $test$ begin
 begin
 execute $patch$${patch}$patch$;
 raise exception 'Missing inherited privilege guard';
 exception when others then
 if sqlerrm not like 'Unexpected effective %' then raise; end if;
 end;
end $test$;
rollback;`
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'supabase_db_v2-app',
      'psql',
      '-X',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'postgres',
      '-d',
      'postgres',
    ],
    { input: inheritance, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] },
  )
  console.log('Inherited TRUNCATE correctly rejects patch; test role and grants rolled back.')
  const normalization = `begin;
grant truncate,references,trigger,delete,maintain on public.profiles,public.user_settings to public;
revoke execute on function public.health_os_v2_is_valid_timezone(text) from public,anon,authenticated,health_os_routine_rpc;
${patch}
do $$ begin
if has_table_privilege('authenticated','public.profiles','TRUNCATE')
or has_any_column_privilege('authenticated','public.profiles','REFERENCES')
or not has_function_privilege('authenticated','public.health_os_v2_is_valid_timezone(text)','EXECUTE')
or has_function_privilege('anon','public.health_os_v2_is_valid_timezone(text)','EXECUTE') then
raise exception 'PUBLIC normalization failed'; end if;
end $$;
rollback;`
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'supabase_db_v2-app',
      'psql',
      '-X',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'postgres',
      '-d',
      'postgres',
    ],
    { input: normalization, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] },
  )
  console.log(
    'Permissive PUBLIC grants removed and explicit helper privileges restored; rolled back.',
  )
} catch (error) {
  console.error(String(error.stderr || error.message).slice(-2000))
  process.exitCode = 1
}
