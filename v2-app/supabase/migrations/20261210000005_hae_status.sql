-- Only the most recent classified rejection per token. No payload, values, URL or provider text.
alter table hae_private.tokens add column failed_at timestamptz, add column failed_status smallint check(failed_status in(409,413,422));
grant update(failed_at,failed_status) on hae_private.tokens to health_os_hae;
create function public.hae_rejection(p_digest text,p_status integer) returns void language plpgsql security definer set search_path='' as $$
declare u uuid;
begin
 perform set_config('hae.digest',p_digest,true);
 select owner into u from hae_private.tokens where digest=p_digest;
 if u is null then return; end if;
 perform set_config('hae.owner',u::text,true);
 update hae_private.tokens set failed_at=clock_timestamp(),failed_status=p_status where digest=p_digest and owner=u and revoked is null and expires>clock_timestamp();
end$$;
revoke all on function public.hae_rejection(text,integer) from public,anon,authenticated,service_role;
grant execute on function public.hae_rejection(text,integer) to service_role;
grant health_os_hae to postgres;
grant create on schema public to health_os_hae;
alter function public.hae_rejection(text,integer) owner to health_os_hae;
do $$
begin
 execute replace(pg_get_functiondef('public.hae_status()'::regprocedure),'''active'',revoked is null','''failed_at'',failed_at,''failed_status'',failed_status,''active'',revoked is null');
end$$;
revoke create on schema public from health_os_hae;
revoke health_os_hae from postgres;
