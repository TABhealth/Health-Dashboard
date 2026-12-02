-- Final ACL normalization before any application access. No data backfill.
-- Does not change RLS, owners, role membership, or managed Supabase defaults.
revoke all on public.profiles, public.user_settings from public, anon, authenticated;
do $$ declare t text; c record; r text; begin
  foreach t in array array['profiles','user_settings'] loop
    for c in select attname from pg_attribute where attrelid=('public.'||t)::regclass and attnum>0 and not attisdropped loop
      foreach r in array array['PUBLIC','anon','authenticated'] loop
        execute format('revoke all (%I) on public.%I from %s',c.attname,t,case when r='PUBLIC' then 'PUBLIC' else quote_ident(r) end);
      end loop;
    end loop;
  end loop;
end $$;
grant select,insert,update on public.profiles,public.user_settings to authenticated;
grant usage on schema public to authenticated, health_os_routine_rpc;

-- Comparable non-DML rights are unnecessary on every application table.
do $$ declare t text; c record; r text; begin
 foreach t in array array['routine_definitions','routine_versions','routine_instances','routine_tasks','routine_status_events','routine_exceptions','routine_exception_revisions'] loop
   execute format('revoke truncate,delete,references,trigger,maintain on public.%I from public,anon,authenticated',t);
   for c in select attname from pg_attribute where attrelid=('public.'||t)::regclass and attnum>0 and not attisdropped loop
     execute format('revoke references (%I) on public.%I from public,anon,authenticated',c.attname,t);
   end loop;
 end loop;
end $$;

revoke all on function public.health_os_v2_is_valid_timezone(text) from public,anon,authenticated,service_role;
grant execute on function public.health_os_v2_is_valid_timezone(text) to authenticated,health_os_routine_rpc;
-- Triggers execute through their installed trigger binding, not a direct API call.
do $$ declare f record; begin
 for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname like 'health_os_v2_%' and p.prorettype='trigger'::regtype loop
   execute format('revoke execute on function %s from public,anon,authenticated',f.signature);
 end loop;
end $$;

-- Fail closed if unexpected inherited privileges would bypass this ACL cleanup.
-- Do not revoke a shared parent role or weaken managed system roles automatically.
do $$ declare t text; r text; privilege text; begin
 foreach t in array array['profiles','user_settings','routine_definitions','routine_versions','routine_instances','routine_tasks','routine_status_events','routine_exceptions','routine_exception_revisions'] loop
   foreach r in array array['anon','authenticated'] loop
     foreach privilege in array array['TRUNCATE','DELETE','REFERENCES','TRIGGER','MAINTAIN'] loop
       if has_table_privilege(r,('public.'||t)::regclass,privilege) then
         raise exception 'Unexpected effective % privilege for % on %; review inherited roles',privilege,r,t;
       end if;
     end loop;
   end loop;
 end loop;
end $$;
