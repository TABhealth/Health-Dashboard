-- JSON v2: the workout UUID, not the last device in the stream, binds the source.
-- No data rewrite. Keep the existing stream for kind/zone and legacy v1.
-- Existing review snapshots stay intact and are rechecked under the same owner lock.
do $migration$
declare
 original text := pg_get_functiondef('hae_private.process(text,jsonb,uuid)'::regprocedure);
 revised text;
begin
 revised:=replace(original,'automatic boolean; needs_source boolean;',
   'automatic boolean; needs_source boolean; by_id boolean; stale_ids text[]:=''{}''; edited_ids text[]:=''{}'';');
 if revised=original then raise exception 'Unexpected declarations'; end if;
 original:=revised;
 revised:=replace(original,'select array_agg(f) into mixed', $guard$
 -- Verify one complete header per UUID before either pass. Series keys are UUID/UTC.
 if t.version=2 and exists(select from jsonb_array_elements(p_rows) x
                          where starts_with(x->>'metric','workout_')) then
   if not ('workouts'=any(t.scopes)) then raise sqlstate 'PT403' using message='SCOPE_DENIED'; end if;
   if t.kind<>'sample' then raise sqlstate 'PT409' using message='INVALID_READING'; end if;
   if exists(
    with packet as materialized (
      select x.*,split_part(external_id,'/',1) wid,starts_with(metric,'workout_series_') series
      from jsonb_to_recordset(p_rows) x(metric text,external_id text,source text,at timestamptz,
        "end" timestamptz,stage text,unit text,value numeric)
      where starts_with(metric,'workout_')
    ), headers as (
      select *,count(*) over(partition by at) simultaneous from packet where metric='workout_duration'
    )
    select from packet x left join headers h on x.wid=h.external_id
    where h.wid is null or h.wid !~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'
       or h.simultaneous>1 or h.unit<>'s' or h."end" is null or h."end"<h.at
       or h.value>extract(epoch from h."end"-h.at)+1 or nullif(btrim(h.stage),'') is null
       or (x.source,x.stage) is distinct from (h.source,h.stage)
       or (x.series and (x."end" is not null or x.external_id<>x.wid||'/'||to_char(x.at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"')))
       or (not x.series and (x.external_id,x.at,x."end") is distinct from (h.external_id,h.at,h."end"))
       or x.metric='workout_elapsed'
   ) then raise sqlstate 'PT409' using message='AMBIGUOUS'; end if;
   -- Reject collisions and conflicting metadata instead of combining two sessions.
   if exists(
     select from jsonb_to_recordset(p_rows) h(metric text,external_id text,source text,at timestamptz,"end" timestamptz,stage text)
     join hae_private.readings old on old.owner=t.owner and old.metric in ('workout_duration','workout_elapsed')
       and (old.identity=h.external_id or old.at=h.at)
     where h.metric='workout_duration' and
       (old.identity,old.at,old.ends,old.source,old.stage,old.metric) is distinct from
       (h.external_id,h.at,h."end",h.source,h.stage,h.metric)
   ) then raise sqlstate 'PT409' using message='SOURCE_CONFLICT'; end if;
   if pending.id is not null and approved is null and pending.packet<>p_rows and exists(
     select from jsonb_array_elements(pending.packet) a join jsonb_array_elements(p_rows) b
       on a->>'external_id'=b->>'external_id'
     where a->>'metric'='workout_duration' and b->>'metric'='workout_duration'
   ) then raise sqlstate 'PT409' using message='REVIEW_PENDING'; end if;
 end if;
 select array_agg(f) into mixed$guard$);
 if original=revised then raise exception 'Missing preflight'; end if;
 original:=revised;
 revised:=replace(original,'x(metric text,source text) group by 1',
   'x(metric text,source text) where not (t.version=2 and starts_with(metric,''workout_'')) group by 1');
 if original=revised then raise exception 'Missing family check'; end if;
 original:=revised;
 revised:=replace(original,'changed:=s.owner is not null and s.source<>r.source;', $guard$
 by_id:=t.version=2 and fam='workout';
 if by_id and prior.id is not null and (prior.source,prior.stage,prior.at,prior.ends,prior.unit)
    is distinct from (r.source,r.stage,r.at,r."end",r.unit) then
    raise sqlstate 'PT409' using message='SOURCE_CONFLICT';
 end if;
 changed:=not by_id and s.owner is not null and s.source<>r.source;$guard$);
 if original=revised then raise exception 'Missing source switch'; end if;
 original:=revised;
 revised:=replace(original,'(h.source,h.at,h.ends,h.value,h.unit,h.stage) is not distinct from
        (r.source,r.at,r."end",r.value,r.unit,r.stage)) then', $guard$(h.source,h.at,h.ends,h.value,h.unit,h.stage) is not distinct from
        (r.source,r.at,r."end",r.value,r.unit,r.stage)) then
      if by_id and pass=1 then stale_ids:=array_append(stale_ids,split_part(r.external_id,'/',1)); end if;$guard$);
 if original=revised then raise exception 'Missing history check'; end if;
 original:=revised;
 revised:=replace(original,'if t.kind<>''aggregate'' and (', $guard$if by_id then edited_ids:=array_append(edited_ids,split_part(r.external_id,'/',1)); end if;
   if not by_id and t.kind<>'aggregate' and ($guard$);
 if original=revised then raise exception 'Missing overlap check'; end if;
 original:=revised;
 revised:=replace(original,'if needs_source or (prior.id is not null and not automatic) then', $guard$
   -- Reproduce the original diff only for the exact pending packet. Never waive
   -- matching of id, old value, revision, source and snapshot at approval.
   if by_id and pending.packet=p_rows and prior.id is null and s.source<>r.source and exists(
     select from jsonb_array_elements(pending.changes) a where a->>'metric'=r.metric
       and (a->>'at')::numeric=extract(epoch from r.at) and a->>'source'=r.source and a->>'before' is null) then
     needs_source:=true;
   end if;
   if needs_source or (prior.id is not null and not automatic) then$guard$);
 if original=revised then raise exception 'Missing approval check'; end if;
 original:=revised;
 revised:=replace(original,'if approved is not null then', $guard$
  if stale_ids && edited_ids then raise sqlstate 'PT409' using message='SUPERSEDED_VALUE'; end if;
  if approved is not null then$guard$);
 if original=revised then raise exception 'Missing snapshot check'; end if;
 execute revised;

 original:=pg_get_functiondef('hae_private.protect_reading()'::regprocedure);
 revised:=replace(original,'(s.source,s.kind,s.zone)=(new.source,new.kind,new.zone)', $guard$
 (s.kind,s.zone)=(new.kind,new.zone) and (s.source=new.source or
 (family_name='workout' and new.kind='sample' and exists(
   select from hae_private.tokens t where t.owner=new.owner and t.digest=current_setting('hae.digest',true)
     and t.version=2 and 'workouts'=any(t.scopes) and t.revoked is null and t.expires>clock_timestamp()
 )))$guard$);
 if original=revised then raise exception 'Missing stream trigger'; end if;
 execute revised;
end$migration$;

-- Display actual workout origins without exposing UUIDs or changing the v1 registry.
grant health_os_hae to postgres;
grant create on schema public to health_os_hae;
do $migration$
declare
 original text:=pg_get_functiondef('public.hae_status()'::regprocedure);
 revised text;
begin
 revised:=replace(original,'from hae_private.streams where owner=u)', $sources$from (
    select family,source,kind,zone,switched_on from hae_private.streams where owner=u and family<>'workout'
    union all
    select distinct 'workout',source,kind,zone,null::date from hae_private.readings
      where owner=u and metric in ('workout_duration','workout_elapsed')
  ) origins)$sources$);
 if original=revised then raise exception 'Missing status projection'; end if;
 execute revised;
end$migration$;
revoke create on schema public from health_os_hae;
revoke health_os_hae from postgres;
