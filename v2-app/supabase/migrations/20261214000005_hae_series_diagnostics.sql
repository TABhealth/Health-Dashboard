-- No backfill. Only fixed categories, never submitted names, units, times or values.
-- Defaults attach validated diagnostics to the existing inserts in this transaction.
alter table hae_private.runs add column issues text[], add column omitted text[];
alter table hae_private.failures add column issues text[];
alter table hae_private.runs
 alter column issues set default nullif(current_setting('hae.issues',true),'')::text[],
 alter column omitted set default nullif(current_setting('hae.omitted',true),'')::text[];
alter table hae_private.failures
 alter column issues set default nullif(current_setting('hae.issues',true),'')::text[];

grant health_os_hae to postgres;
grant create on schema public to health_os_hae;
create function public.hae_format_batch(p_digest text,p_rows jsonb,p_issues text[],p_omitted text[])
returns integer language plpgsql security definer set search_path='' as $$
declare
 t hae_private.tokens;
 allowed constant text[]:=array['INVALID_METRICS','INVALID_METRIC','INVALID_SAMPLE','INVALID_SOURCE','INVALID_RANGE','SLEEP_TIME','INCONSISTENT_INTERVAL','INVALID_SLEEP','SLEEP_STAGE','SLEEP_DURATION','UNSUPPORTED_SLEEP_SUMMARY','EMPTY_SUMMARY','LEAN_MASS_UNIT','VO2_UNIT','INVALID_WORKOUTS','INVALID_WORKOUT','INVALID_WORKOUT_ID','WORKOUT_SOURCE_REQUIRED','MISSING_DURATION','INVALID_DURATION','INVALID_WORKOUT_QUANTITY','INVALID_SERIES','INVALID_SERIES_UNIT','INVALID_SERIES_VALUE',
 'INVALID_JSON','INVALID_STRUCTURE','SOURCE_MISSING','SOURCE_NOT_SELECTED','MULTIPLE_SOURCES','INVALID_TIMESTAMP','INVALID_AGGREGATE_BOUNDARY','INVALID_UNIT','INVALID_VALUE','UNSUPPORTED_METRIC','EMPTY_EXPORT','BATCH_LIMIT','AMBIGUOUS_IDENTITY','UNSUPPORTED_DATA_TYPE'];
 supported constant text[]:=array['sleep_analysis','vo2_max','weight','lean_body_mass','body_fat_percentage'];
begin
 if p_issues is null or array_ndims(p_issues) is distinct from 1 or cardinality(p_issues) not between 1 and 48
 or not p_issues <@ allowed or array_position(p_issues,null) is not null
 or p_omitted is null or cardinality(p_omitted)>5 or not p_omitted <@ supported
 or array_position(p_omitted,null) is not null or jsonb_typeof(p_rows) is distinct from 'array'
 then raise exception 'INVALID_DIAGNOSTICS'; end if;
 perform set_config('hae.digest',p_digest,true);
 select * into t from hae_private.tokens where digest=p_digest;
 if t.id is null then raise sqlstate 'PT403' using message='INVALID_TOKEN'; end if;
 perform set_config('hae.owner',t.owner::text,true);
 perform pg_advisory_xact_lock(hashtextextended(t.owner::text,419));
 perform 1 from hae_private.tokens where id=t.id and revoked is null and expires>clock_timestamp() for share;
 if not found then raise sqlstate 'PT403' using message='INVALID_TOKEN'; end if;
 perform set_config('hae.issues',p_issues::text,true);
 if p_rows<>'[]'::jsonb then
   if t.version<>2 or t.kind<>'sample' or cardinality(p_omitted)=0
     or not p_issues <@ array['SLEEP_STAGE','VO2_UNIT','LEAN_MASS_UNIT','INVALID_UNIT']
     or exists(select from unnest(p_omitted) m where not hae_private.metric_scope(m)=any(t.scopes))
     or exists(select from jsonb_array_elements(p_rows) r where not (r->>'metric'=any(supported))
       or r->>'metric'=any(p_omitted) or r->>'external_id' is not null)
   then raise sqlstate 'PT403' using message='SCOPE_DENIED'; end if;
   -- No partial corrections or source changes requiring manual review.
   begin
     perform set_config('hae.omitted',p_omitted::text,true);
     perform set_config('response.status','200',true);
     perform hae_private.process(p_digest,p_rows,null);
     if current_setting('response.status',true)='202' then
       raise sqlstate 'HA001' using message='REVIEW_REQUIRED';
     end if;
     perform set_config('hae.omitted','',true);
     perform set_config('hae.issues','',true);
     return 207;
   exception when sqlstate 'HA001' then
     null; -- Subtransaction rolled back, including any new pending decision.
   when sqlstate 'PT409' then
     perform public.hae_rejection(p_digest,409,case when sqlerrm in
      ('STREAM_CONFLICT','REVIEW_PENDING','SOURCE_CONFLICT','OVERLAPPING_DEVICE','AMBIGUOUS','SUPERSEDED_VALUE','INVALID_READING','SPLIT_REVIEW') then sqlerrm end);
     perform set_config('hae.issues','',true);
     return 409;
   end;
 end if;
 perform public.hae_rejection(p_digest,422,p_issues[array_lower(p_issues,1)]);
 perform set_config('hae.issues','',true);
 return 422;
end$$;
revoke all on function public.hae_format_batch(text,jsonb,text[],text[]) from public,anon,authenticated,service_role;
grant execute on function public.hae_format_batch(text,jsonb,text[],text[]) to service_role;
alter function public.hae_format_batch(text,jsonb,text[],text[]) owner to health_os_hae;

do $migration$
declare
 original text:=pg_get_functiondef('public.hae_status()'::regprocedure);
 revised text;
begin
 revised:=replace(original,'''repeated'',repeated)', '''repeated'',repeated,''issues'',issues,''omitted'',omitted)');
 if revised=original then raise exception 'MISSING_RUNS'; end if;
 original:=revised;
 revised:=replace(original,'''reason'',reason)', '''reason'',reason,''issues'',issues)');
 if revised=original then raise exception 'MISSING_FAILURES'; end if;
 execute revised;
end$migration$;
revoke create on schema public from health_os_hae;
revoke health_os_hae from postgres;
notify pgrst,'reload schema';
