-- Only the last rejection per access. Existing rejections stay unclassified.
alter table hae_private.tokens add column failed_reason text
 check (failed_reason is null or (failed_status is not distinct from 422 and failed_reason in
 ('INVALID_JSON','INVALID_STRUCTURE','SOURCE_MISSING','SOURCE_NOT_SELECTED','MULTIPLE_SOURCES','INVALID_TIMESTAMP','INVALID_AGGREGATE_BOUNDARY','INVALID_UNIT','INVALID_VALUE','UNSUPPORTED_METRIC','EMPTY_EXPORT','BATCH_LIMIT','AMBIGUOUS_IDENTITY','UNSUPPORTED_DATA_TYPE')));
grant update(failed_reason) on hae_private.tokens to health_os_hae;

grant health_os_hae to postgres;
grant create on schema public to health_os_hae;
-- Default preserves the old worker's two-argument calls during rollout.
drop function public.hae_rejection(text,integer);
create function public.hae_rejection(p_digest text,p_status integer,p_reason text default null)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid;
begin
 perform set_config('hae.digest',p_digest,true);
 select owner into u from hae_private.tokens where digest=p_digest;
 if u is null then return; end if;
 perform set_config('hae.owner',u::text,true);
 update hae_private.tokens set failed_at=clock_timestamp(),failed_status=p_status,failed_reason=p_reason
 where digest=p_digest and owner=u and revoked is null and expires>clock_timestamp();
end$$;
revoke all on function public.hae_rejection(text,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.hae_rejection(text,integer,text) to service_role;
alter function public.hae_rejection(text,integer,text) owner to health_os_hae;
do $$
declare original text; revised text;
begin
 original:=pg_get_functiondef('public.hae_status()'::regprocedure);
 revised:=replace(original,'''failed_status'',failed_status','''failed_status'',failed_status,''failed_reason'',failed_reason');
 if original=revised then raise exception 'MISSING_STATUS'; end if;
 execute revised;
end$$;
revoke create on schema public from health_os_hae;
revoke health_os_hae from postgres;
notify pgrst,'reload schema';
