-- Only verified account IDs, never MFA secrets. No writes to the managed Auth schema.
create view hae_private.enrolled with (security_barrier=true) as
 select distinct user_id from auth.mfa_factors where status='verified';
revoke all on hae_private.enrolled from public,anon,authenticated,service_role;
grant select on hae_private.enrolled to health_os_hae;
create function public.health_os_mfa_ok() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'aal','')='aal2'
 or not exists(select from hae_private.enrolled where user_id=coalesce(
 nullif(current_setting('request.jwt.claim.sub',true),''),
 nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid)
$$;
revoke all on function public.health_os_mfa_ok() from public,anon,authenticated,service_role;
grant execute on function public.health_os_mfa_ok() to authenticated,postgres;
grant health_os_hae to postgres;
grant create on schema public to health_os_hae;
alter function public.health_os_mfa_ok() owner to health_os_hae;
revoke create on schema public from health_os_hae;
revoke health_os_hae from postgres;

-- Retain existing privileges on the identity bridge used by definer RPCs.
create or replace function public.health_os_v2_routine_caller_id() returns uuid
language sql stable security definer set search_path='' as $$
 select case when public.health_os_mfa_ok() then auth.uid() end
$$;
do $$
declare t regclass;
begin
 for t in select oid::regclass from pg_class where relnamespace='public'::regnamespace and relkind in ('r','p') and relrowsecurity loop
 execute format('create policy health_mfa on %s as restrictive for all to authenticated using ((select public.health_os_mfa_ok())) with check ((select public.health_os_mfa_ok()))',t);
 end loop;
end$$;
create policy health_mfa on storage.objects as restrictive for all to authenticated
 using ((select public.health_os_mfa_ok())) with check ((select public.health_os_mfa_ok()));
