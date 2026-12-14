-- A higher revision than this marker is protected. Existing corrections start protected.
alter table hae_private.readings add column auto_revision integer not null default 1
 check(auto_revision between 1 and revision);
grant update(auto_revision) on hae_private.readings to health_os_hae;

create or replace function hae_private.process(p_digest text,p_rows jsonb,approved uuid) returns void language plpgsql set search_path='' as $$
declare
 t hae_private.tokens; s hae_private.streams; prior hae_private.readings; r record; pending hae_private.reviews;
 reading uuid; rev integer; body_code text; body_id uuid;
 n integer:=0; c integer:=0; d integer:=0; ident text; fam text; day_key date;
 diff jsonb:='[]'; snap bytea; changed boolean; mixed text[];
 automatic boolean; needs_source boolean; today date;
begin
 perform set_config('hae.digest',p_digest,true);
 select * into t from hae_private.tokens where digest=p_digest;
 if t.id is null then raise exception 'INVALID_TOKEN'; end if;
 perform set_config('hae.owner',t.owner::text,true);
 perform pg_advisory_xact_lock(hashtextextended(t.owner::text,419));
 perform 1 from hae_private.tokens where id=t.id and revoked is null and expires>clock_timestamp() for share;
 if not found then raise sqlstate 'PT403' using message='INVALID_TOKEN'; end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 10000 then raise exception 'INVALID_BATCH'; end if;
 today:=(transaction_timestamp() at time zone t.zone)::date;
 delete from hae_private.reviews where owner=t.owner and created<now()-interval '48 hours';
 select * into pending from hae_private.reviews where access_id=t.id;
 if exists(select 1 from jsonb_to_recordset(p_rows) x(metric text,at timestamptz,external_id text)
   group by metric,coalesce(external_id,extract(epoch from at)::text) having count(*)>1) then raise sqlstate 'PT409' using message='AMBIGUOUS'; end if;
 select array_agg(f) into mixed from (select hae_private.family(metric) f from jsonb_to_recordset(p_rows) x(metric text,source text) group by 1 having count(distinct source)>1) q;
 if mixed is not null and t.kind<>'aggregate' then raise sqlstate 'PT409' using message='MULTIPLE_SOURCES'; end if;
 -- Pass 1 validates the entire packet before any measurement write. Pass 2 uses the same account lock.
 for pass in 1..2 loop
 for r in select * from jsonb_to_recordset(p_rows) as x(metric text,source text,at timestamptz,"end" timestamptz,value numeric,unit text,kind text,stage text,external_id text) order by at,metric loop
 if not coalesce(hae_private.metric_scope(r.metric)=any(t.scopes),false) then raise sqlstate 'PT403' using message='SCOPE_DENIED'; end if;
 if r.source is null or length(r.source) not between 1 and 200 or r.source !~ '[^[:space:]]' or r.source ~ '[[:cntrl:]]'
 or r.kind is distinct from t.kind or r.at is null or r.value is null or r.value<0 or r.value>=1e12 or r.unit is null
 or (r.source like '%|%' and (t.kind<>'aggregate' or r.source ~ '(^[|]|[|]$|[|][|])'))
 or (t.kind='aggregate' and ((r.at at time zone t.zone)::time<>time '00:00' or
   ((r.at at time zone t.zone)::date::timestamp at time zone t.zone)<>r.at or r.external_id is not null))
 then raise sqlstate 'PT409' using message='INVALID_READING'; end if;
 fam:=hae_private.family(r.metric);
 day_key:=(r.at at time zone t.zone)::date;
 select * into s from hae_private.streams where owner=t.owner and family=fam;
 if s.owner is not null and (s.kind<>t.kind or s.zone<>t.zone) then raise sqlstate 'PT409' using message='STREAM_CONFLICT'; end if;
 ident:=coalesce(r.external_id,extract(epoch from r.at)::text);
 select * into prior from hae_private.readings where owner=t.owner and metric=r.metric and identity=ident;
 if prior.id is not null and (prior.at,prior.ends,prior.value,prior.unit,prior.stage,prior.source) is not distinct from
   (r.at,r."end",r.value,r.unit,r.stage,r.source) then
   if pass=2 then d:=d+1; end if;
   continue;
 end if;
 changed:=s.owner is not null and s.source<>r.source;
 -- Skip known replays in both passes, including previous source-only revisions.
 if prior.id is not null then
    snap:=sha256(convert_to(jsonb_build_array(extract(epoch from r.at),extract(epoch from r."end"),trim_scale(r.value),r.unit,r.stage)::text,'UTF8'));
    if exists(select from hae_private.superseded v where v.reading=prior.id and v.fingerprint=snap)
       or exists(select from hae_private.history h where h.reading=prior.id and
        (h.source,h.at,h.ends,h.value,h.unit,h.stage) is not distinct from
        (r.source,r.at,r."end",r.value,r.unit,r.stage)) then
      if pass=2 then d:=d+1; end if;
      continue;
    end if;
 end if;
 -- Only cumulative counters have a reliable direction during the short sync window.
 automatic:=prior.id is not null and t.kind='aggregate'
   and r.metric in ('step_count','active_energy','walking_running_distance','apple_exercise_time','apple_stand_hour')
   and prior.source=r.source and prior.unit=r.unit and prior.value<r.value
   and prior.revision=prior.auto_revision and prior.local_date between today-1 and today
   and prior.ends is null and r."end" is null and prior.stage is null and r.stage is null
   and not exists(select from hae_private.reviews q, lateral jsonb_array_elements(q.changes) x
      where q.owner=t.owner and q.id is distinct from approved and x->>'metric'=r.metric and x->>'day'=day_key::text);
 if pass=1 then
   if t.kind<>'aggregate' and (
      (s.switched_on is not null and day_key<s.switched_on) or
      (changed and (prior.id is not null or exists(select from hae_private.readings h where h.owner=t.owner and hae_private.family(h.metric)=fam and (h.local_date>=day_key or h.ends>r.at))))
   ) then raise sqlstate 'PT409' using message='OVERLAPPING_DEVICE'; end if;
   -- A daily source is known only after it has actually been accepted for this family.
   needs_source:=changed or coalesce(fam=any(mixed),false) or (s.owner is null and r.source like '%|%');
   if needs_source and t.kind='aggregate' and s.owner is not null then
     needs_source:=not exists(
       select from hae_private.readings h
       where h.owner=t.owner and hae_private.family(h.metric)=fam and h.kind='aggregate'
         and (h.source=r.source or exists(select from hae_private.history h0 where h0.reading=h.id and h0.source=r.source)));
   end if;
   if needs_source or (prior.id is not null and not automatic) then
    if jsonb_array_length(diff)>=500 then raise sqlstate 'PT409' using message='SPLIT_REVIEW'; end if;
    diff:=diff||jsonb_build_array(jsonb_build_object('metric',r.metric,'day',day_key,'source',r.source,'before',prior.value,'after',r.value,'unit',r.unit,'previous',coalesce(prior.source,s.source),'revision',prior.revision,'bound',s.source,'at',extract(epoch from r.at)));
   end if;
   continue;
 end if;
 if changed then
   update hae_private.streams set source=r.source,switched_on=day_key where owner=t.owner and family=fam;
 end if;
 if prior.id is not null then
   update hae_private.readings set auto_revision=case when automatic then revision+1 else auto_revision end,
   source=r.source,at=r.at,ends=r."end",local_date=day_key,value=r.value,unit=r.unit,stage=r.stage,revision=revision+1,imported_at=clock_timestamp() where id=prior.id returning id,revision into reading,rev; c:=c+1;
 else
   insert into hae_private.readings(owner,metric,identity,source,kind,at,zone,local_date,ends,value,unit,stage)
   values(t.owner,r.metric,ident,r.source,r.kind,r.at,t.zone,day_key,r."end",r.value,r.unit,r.stage) returning id,revision into reading,rev; n:=n+1;
 end if;
 body_code:=case r.metric when 'weight' then 'weight' when 'body_fat_percentage' then 'body_fat_percent' when 'lean_body_mass' then 'fat_free_mass' end;
 if body_code is not null and t.kind='sample' then
   insert into public.body_measurement_versions(user_id,measurement_id,revision,client_request_id,measured_at,local_date,timezone,source,device,external_id,imported_at)
   values(t.owner,reading,rev,gen_random_uuid(),r.at,day_key,t.zone,'apple_health',r.source,reading::text,now()) returning id into body_id;
   insert into public.body_measurement_values(user_id,version_id,metric_code,unit,value,value_kind) values(t.owner,body_id,body_code,r.unit,r.value,'measured');
 end if;
 end loop;
 if pass=1 then
  if approved is not null then
    if approved is distinct from pending.id or diff is distinct from pending.changes or p_rows is distinct from pending.packet then raise sqlstate 'PT409' using message='STALE_REVIEW'; end if;
    delete from hae_private.reviews where id=approved;
  elsif diff<>'[]' then
    if pending.id is not null and (pending.packet<>p_rows or pending.changes<>diff) then raise sqlstate 'PT409' using message='REVIEW_PENDING'; end if;
    if pending.id is null then insert into hae_private.reviews(owner,access_id,packet,changes) values(t.owner,t.id,p_rows,diff); end if;
    perform set_config('response.status','202',true);
    return;
  end if;
 end if;
 end loop;
 update hae_private.tokens set synced_at=clock_timestamp() where id=t.id;
 insert into hae_private.runs(owner,access_id,added,corrected,repeated) values(t.owner,t.id,n,c,d);
 delete from hae_private.runs where owner=t.owner and id in (select id from hae_private.runs where owner=t.owner order by id desc offset 100);
end$$;
