-- tokens.source stays the access label (including rotations). Never rewrite existing streams.
-- Exact provenance comes from each validated reading, including body device history.
grant health_os_hae to postgres;
grant create on schema public to health_os_hae;
do $$
declare original text; revised text;
begin
 original:=pg_get_functiondef('public.hae_commit(text,jsonb)'::regprocedure);
 revised:=replace(original,'if r.source is distinct from t.source or r.kind is distinct from t.kind', $guard$
 if r.source is null or length(r.source) not between 1 and 200
    or r.source !~ '[^[:space:]]' or r.source ~ '[[:cntrl:]|]'
    or r.kind is distinct from t.kind$guard$);
 if revised=original or position('from hae_private.streams' in revised)=0
    or position('hae_private.metric_scope' in revised)=0 then raise exception 'MISSING_STREAM_GUARD'; end if;
 revised:=replace(revised,'''apple_health'',t.source,reading::text','''apple_health'',r.source,reading::text');
 if position('t.source' in revised)>0 then raise exception 'LABEL_AS_SOURCE'; end if;
 execute revised;

 -- Reuse the RLS-protected registry. No second source history, raw payload or token details.
 original:=pg_get_functiondef('public.hae_status()'::regprocedure);
 revised:=replace(original,'return jsonb_build_object(''tokens'',', $projection$
 return jsonb_build_object('streams',coalesce((
   select jsonb_agg(jsonb_build_object('family',s.family,'source',s.source,'kind',s.kind,'zone',s.zone)
                    order by s.family)
   from hae_private.streams s where s.owner=public.health_os_v2_routine_caller_id()
 ),'[]'::jsonb),'tokens',$projection$);
 if revised=original then raise exception 'MISSING_STATUS'; end if;
 execute revised;
end$$;
revoke create on schema public from health_os_hae;
revoke health_os_hae from postgres;
