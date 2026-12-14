-- Additive, no backfill or replacement of grants. Only allow-listed diagnostics
-- follow the same approved rows into the run log. No rejected samples retained.
alter table hae_private.reviews add column issues text[], add column omitted text[];
alter table hae_private.reviews
 alter column issues set default nullif(current_setting('hae.issues',true),'')::text[],
 alter column omitted set default nullif(current_setting('hae.omitted',true),'')::text[];

grant health_os_hae to postgres;
grant create on schema public to health_os_hae;
create or replace function public.hae_format_batch(p_digest text,p_rows jsonb,p_issues text[],p_omitted text[])
returns integer language plpgsql security definer set search_path='' as $$
declare
 t hae_private.tokens;
 daily constant text[]:=array['step_count','active_energy','walking_running_distance','apple_exercise_time',
 'apple_stand_hour','apple_stand_time','heart_rate','resting_heart_rate','heart_rate_variability','respiratory_rate','oxygen_saturation'];
 source_issue boolean:=coalesce(p_issues[1]='MULTIPLE_SOURCES' and cardinality(p_omitted)>0,false);
 allowed constant text[]:=array['INVALID_METRICS','INVALID_METRIC','INVALID_SAMPLE','INVALID_SOURCE','INVALID_RANGE','SLEEP_TIME','INCONSISTENT_INTERVAL','INVALID_SLEEP','SLEEP_STAGE','SLEEP_DURATION','UNSUPPORTED_SLEEP_SUMMARY','EMPTY_SUMMARY','LEAN_MASS_UNIT','VO2_UNIT','INVALID_WORKOUTS','INVALID_WORKOUT','INVALID_WORKOUT_ID','WORKOUT_SOURCE_REQUIRED','MISSING_DURATION','INVALID_DURATION','INVALID_WORKOUT_QUANTITY','INVALID_SERIES','INVALID_SERIES_UNIT','INVALID_SERIES_VALUE',
 'INVALID_JSON','INVALID_STRUCTURE','SOURCE_MISSING','SOURCE_NOT_SELECTED','MULTIPLE_SOURCES','INVALID_TIMESTAMP','INVALID_AGGREGATE_BOUNDARY','INVALID_UNIT','INVALID_VALUE','UNSUPPORTED_METRIC','EMPTY_EXPORT','BATCH_LIMIT','AMBIGUOUS_IDENTITY','UNSUPPORTED_DATA_TYPE'];
 supported constant text[]:=array['sleep_analysis','vo2_max','weight','lean_body_mass','body_fat_percentage'];
begin
 if p_issues is null or array_ndims(p_issues) is distinct from 1 or cardinality(p_issues) not between 1 and 48
 or array_position(p_issues,null) is not null or p_omitted is null
 or (not source_issue and (not p_issues <@ allowed or cardinality(p_omitted)>5 or not p_omitted <@ supported))
 or array_position(p_omitted,null) is not null or jsonb_typeof(p_rows) is distinct from 'array'
 then raise exception 'INVALID_DIAGNOSTICS'; end if;
 perform set_config('hae.digest',p_digest,true);
 select * into t from hae_private.tokens where digest=p_digest;
 if t.id is null then raise sqlstate 'PT403' using message='INVALID_TOKEN'; end if;
 perform set_config('hae.owner',t.owner::text,true);
 perform pg_advisory_xact_lock(hashtextextended(t.owner::text,419));
 perform 1 from hae_private.tokens where id=t.id and revoked is null and expires>clock_timestamp() for share;
 if not found then raise sqlstate 'PT403' using message='INVALID_TOKEN'; end if;
 if source_issue then
   if array_lower(p_issues,1)<>1 or array_ndims(p_omitted)<>1
     or not p_omitted <@ daily or cardinality(p_omitted)>cardinality(daily)
     or exists(select from unnest(p_omitted) m where not (('SPLIT:'||m)=any(p_issues) or ('LABEL:'||m)=any(p_issues)))
     or exists(select from unnest(p_issues[2:]) code where not exists(
       select from unnest(p_omitted) m where code in ('SPLIT:'||m,'LABEL:'||m)))
   then raise exception 'INVALID_DIAGNOSTICS'; end if;
   if t.version<>2 or t.kind<>'aggregate'
     or exists(select from unnest(p_omitted) m where not coalesce(hae_private.metric_scope(
       case when m='heart_rate' then 'heart_rate_avg' else m end)=any(t.scopes),false))
     or exists(select from (
       select case when r->>'metric' in ('heart_rate_avg','heart_rate_min','heart_rate_max') then 'heart_rate'
       else r->>'metric' end m from jsonb_array_elements(p_rows) r
     ) saved where m is null or not m=any(daily) or m=any(p_omitted))
   then raise sqlstate 'PT403' using message='SCOPE_DENIED'; end if;
 end if;
 perform set_config('hae.issues',p_issues::text,true);
 if p_rows<>'[]'::jsonb then
   if not source_issue and (t.version<>2 or t.kind<>'sample' or cardinality(p_omitted)=0
     or not p_issues <@ array['SLEEP_STAGE','VO2_UNIT','LEAN_MASS_UNIT','INVALID_UNIT']
     or exists(select from unnest(p_omitted) m where not hae_private.metric_scope(m)=any(t.scopes))
     or exists(select from jsonb_array_elements(p_rows) r where not (r->>'metric'=any(supported))
       or r->>'metric'=any(p_omitted) or r->>'external_id' is not null))
   then raise sqlstate 'PT403' using message='SCOPE_DENIED'; end if;
   -- HOS-02 retains its all-or-nothing approval guard. HOS-01 may queue only
   -- verified daily rows; no conflicting device totals enter the review.
   begin
     perform set_config('hae.omitted',p_omitted::text,true);
     perform set_config('response.status','200',true);
     perform hae_private.process(p_digest,p_rows,null);
     if current_setting('response.status',true)='202' then
       if source_issue then
         perform set_config('hae.omitted','',true);
         perform set_config('hae.issues','',true);
         return 202;
       end if;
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

do $migration$
declare
 original text:=pg_get_functiondef('public.hae_status()'::regprocedure);
 revised text;
begin
 revised:=replace(original,'''changes'',q.changes,','''changes'',q.changes,''issues'',q.issues,''omitted'',q.omitted,');
 if original=revised then raise exception 'Missing review projection'; end if;
 execute revised;

 original:=pg_get_functiondef('public.hae_review(uuid,boolean)'::regprocedure);
 revised:=replace(original,'perform hae_private.process(digest_value,item.packet,p_id);',$review$
 perform set_config('hae.issues',coalesce(item.issues::text,''),true);
 perform set_config('hae.omitted',coalesce(item.omitted::text,''),true);
 perform hae_private.process(digest_value,item.packet,p_id);
 perform set_config('hae.issues','',true);
 perform set_config('hae.omitted','',true);$review$);
 if original=revised then raise exception 'Missing review call'; end if;
 execute revised;

 -- Only a new day can use a different combination of previously accepted
 -- contributors. Never infer trust across accounts, metrics or time zones.
 original:=pg_get_functiondef('hae_private.process(text,jsonb,uuid)'::regprocedure);
 revised:=replace(original,'if needs_source or (prior.id is not null and not automatic) then',$accept$
   if needs_source and t.version=2 and t.kind='aggregate' and prior.id is null
      and s.owner is not null and not exists(
        select from jsonb_array_elements(pending.changes) a where a->>'metric'=r.metric
         and (a->>'at')::numeric=extract(epoch from r.at) and a->>'source'=r.source)
      and r.metric in ('step_count','active_energy','walking_running_distance','apple_exercise_time',
        'apple_stand_hour','apple_stand_time','heart_rate_min','heart_rate_avg','heart_rate_max',
        'resting_heart_rate','heart_rate_variability','respiratory_rate','oxygen_saturation') then
     needs_source:=exists(
       select from unnest(string_to_array(r.source,'|')) member_name
       where not exists(
        select from hae_private.readings h
        where h.owner=t.owner and h.metric=r.metric and h.kind='aggregate' and h.zone=t.zone
          and (member_name=any(string_to_array(h.source,'|')) or exists(
            select from hae_private.history v where v.owner=t.owner and v.reading=h.id
            and member_name=any(string_to_array(v.source,'|'))))));
   end if;
   if needs_source or (prior.id is not null and not automatic) then$accept$);
 if original=revised then raise exception 'Missing daily policy'; end if;
 original:=revised;
 -- Separate independent metrics from an approval, never split a heart-rate triple.
 -- Reuse the same writer under the owner lock. An exception rolls both parts back.
 revised:=replace(original,'elsif diff<>''[]'' then',$partition$
  elsif diff<>'[]' then
    if t.version=2 and t.kind='aggregate' and pending.packet is distinct from p_rows
      and (nullif(current_setting('hae.omitted',true),'') is not null or
        exists(select from jsonb_array_elements(diff) x where x->>'source' is distinct from x->>'previous'))
    then
      declare
        held text[]; ready jsonb; waiting jsonb;
        prev_issues text:=coalesce(current_setting('hae.issues',true),'');
        prev_omitted text:=coalesce(current_setting('hae.omitted',true),'');
      begin
        select array_agg(distinct case when x->>'metric' in ('heart_rate_min','heart_rate_max','heart_rate_avg')
          then 'heart_rate' else x->>'metric' end) into held from jsonb_array_elements(diff) x;
        select jsonb_agg(x order by pos) filter(where not deferred),
          jsonb_agg(x order by pos) filter(where deferred) into ready,waiting
        from (select x,pos,(case when x->>'metric' in ('heart_rate_min','heart_rate_max','heart_rate_avg')
          then 'heart_rate' else x->>'metric' end)=any(held) deferred
          from jsonb_array_elements(p_rows) with ordinality a(x,pos)) partitioned;
        if ready is not null then
          perform set_config('hae.issues',(array_append(nullif(prev_issues,'')::text[],'AWAITING_APPROVAL'))::text,true);
          perform set_config('hae.omitted',(nullif(prev_omitted,'')::text[]||held)::text,true);
          perform set_config('response.status','200',true);
          perform hae_private.process(p_digest,ready,null);
          if current_setting('response.status',true)='202' then
            raise sqlstate 'PT409' using message='REVIEW_PENDING';
          end if;
          perform set_config('hae.issues',prev_issues,true);
          perform set_config('hae.omitted',prev_omitted,true);
          p_rows:=waiting;
        end if;
      end;
    end if;$partition$);
 if original=revised then raise exception 'Missing review partition'; end if;
 execute revised;
end$migration$;
revoke create on schema public from health_os_hae;
revoke health_os_hae from postgres;
notify pgrst,'reload schema';
