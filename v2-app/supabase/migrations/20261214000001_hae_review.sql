-- Existing streams remain the current source. No data rewrite or fabricated old versions.
alter table hae_private.runs add column access_id uuid references hae_private.tokens(id) on delete set null;
alter table hae_private.tokens add column synced_at timestamptz;
alter table hae_private.streams add column switched_on date;
grant update(source,switched_on) on hae_private.streams to health_os_hae;
grant update(source) on hae_private.readings to health_os_hae;
grant update(synced_at) on hae_private.tokens to health_os_hae;

create table hae_private.reviews(
 id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users on delete cascade,
 access_id uuid unique not null references hae_private.tokens on delete cascade,
 created timestamptz not null default clock_timestamp(),
 packet jsonb not null check(jsonb_array_length(packet) between 1 and 10000),
 changes jsonb not null check(jsonb_array_length(changes)>0)
);
create index hae_review_owner on hae_private.reviews(owner);
create table hae_private.history(
 owner uuid not null references auth.users on delete cascade,
 reading uuid not null references hae_private.readings on delete cascade,
 revision integer not null, source text not null, at timestamptz not null, ends timestamptz,
 value numeric not null, unit text not null, stage text, imported_at timestamptz not null,
 primary key(reading,revision)
);
create index hae_history_owner on hae_private.history(owner);
create table hae_private.failures(
 owner uuid not null references auth.users on delete cascade,
 access_id uuid not null references hae_private.tokens on delete cascade,
 at timestamptz not null, status integer not null, reason text,
 primary key(owner,at,access_id)
);
do $$ declare t text;
begin
 foreach t in array array['reviews','history','failures'] loop
 execute format('alter table hae_private.%I enable row level security',t);
 execute format('revoke all on hae_private.%I from public,anon,authenticated,service_role',t);
 execute format('grant select,insert on hae_private.%I to health_os_hae',t);
 execute format('create policy hae_owner on hae_private.%I to health_os_hae using(owner=nullif(current_setting(''hae.owner'',true),'''')::uuid) with check(owner=nullif(current_setting(''hae.owner'',true),'''')::uuid)',t);
 end loop;
end$$;
grant delete on hae_private.reviews,hae_private.failures to health_os_hae;
insert into hae_private.failures select owner,id,failed_at,failed_status,failed_reason from hae_private.tokens where failed_at is not null;

create function hae_private.token_event() returns trigger language plpgsql set search_path='' as $$
begin
 if new.revoked is not null then
   delete from hae_private.reviews where access_id=new.id;
 elsif new.failed_at is distinct from old.failed_at then
   insert into hae_private.failures values(new.owner,new.id,new.failed_at,new.failed_status,new.failed_reason);
   delete from hae_private.failures where owner=new.owner and at < (select at from hae_private.failures where owner=new.owner order by at desc offset 99 limit 1);
 end if;
 return new;
end$$;
create trigger hae_event after update of failed_at,revoked on hae_private.tokens for each row execute function hae_private.token_event();

create or replace function hae_private.protect_reading() returns trigger language plpgsql set search_path='' as $$
declare family_name text:=hae_private.family(new.metric);
begin
 insert into hae_private.streams(owner,family,source,kind,zone) values(new.owner,family_name,new.source,new.kind,new.zone) on conflict do nothing;
 if not exists(select from hae_private.streams s where s.owner=new.owner and s.family=family_name and (s.source,s.kind,s.zone)=(new.source,new.kind,new.zone)) then raise sqlstate 'PT409' using message='SOURCE_CONFLICT'; end if;
 if tg_op='UPDATE' then
   if exists(select from hae_private.superseded where reading=new.id and fingerprint=hae_private.fingerprint(new)) then raise sqlstate 'PT409' using message='SUPERSEDED_VALUE'; end if;
   if hae_private.fingerprint(old)<>hae_private.fingerprint(new) then
     insert into hae_private.superseded values(new.owner,new.id,hae_private.fingerprint(old));
   end if;
   insert into hae_private.history values(old.owner,old.id,old.revision,old.source,old.at,old.ends,old.value,old.unit,old.stage,old.imported_at);
 end if;
 return new;
end$$;

-- Private worker. Only the authenticated review RPC can pass a saved decision.
create function hae_private.process(p_digest text,p_rows jsonb,approved uuid) returns void language plpgsql set search_path='' as $$
declare
 t hae_private.tokens; s hae_private.streams; prior hae_private.readings; r record; pending hae_private.reviews;
 reading uuid; rev integer; body_code text; body_id uuid;
 n integer:=0; c integer:=0; d integer:=0; ident text; fam text; day_key date;
 diff jsonb:='[]'; snap bytea; changed boolean; mixed text[];
begin
 perform set_config('hae.digest',p_digest,true);
 select * into t from hae_private.tokens where digest=p_digest;
 if t.id is null then raise exception 'INVALID_TOKEN'; end if;
 perform set_config('hae.owner',t.owner::text,true);
 perform pg_advisory_xact_lock(hashtextextended(t.owner::text,419));
 perform 1 from hae_private.tokens where id=t.id and revoked is null and expires>clock_timestamp() for share;
 if not found then raise sqlstate 'PT403' using message='INVALID_TOKEN'; end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 10000 then raise exception 'INVALID_BATCH'; end if;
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
 if pass=1 then
   if prior.id is not null then
    snap:=sha256(convert_to(jsonb_build_array(extract(epoch from r.at),extract(epoch from r."end"),trim_scale(r.value),r.unit,r.stage)::text,'UTF8'));
    if exists(select from hae_private.superseded v where v.reading=prior.id and v.fingerprint=snap) then raise sqlstate 'PT409' using message='SUPERSEDED_VALUE'; end if;
   end if;
   if t.kind<>'aggregate' and (
      (s.switched_on is not null and day_key<s.switched_on) or
      (changed and (prior.id is not null or exists(select from hae_private.readings h where h.owner=t.owner and hae_private.family(h.metric)=fam and (h.local_date>=day_key or h.ends>r.at))))
   ) then raise sqlstate 'PT409' using message='OVERLAPPING_DEVICE'; end if;
   if changed or fam=any(mixed) or prior.id is not null or (s.owner is null and r.source like '%|%') then
    if jsonb_array_length(diff)>=500 then raise sqlstate 'PT409' using message='SPLIT_REVIEW'; end if;
    diff:=diff||jsonb_build_array(jsonb_build_object('metric',r.metric,'day',day_key,'source',r.source,'before',prior.value,'after',r.value,'unit',r.unit,'previous',coalesce(prior.source,s.source),'revision',prior.revision,'bound',s.source,'at',extract(epoch from r.at)));
   end if;
   continue;
 end if;
 if changed then
   update hae_private.streams set source=r.source,switched_on=day_key where owner=t.owner and family=fam;
 end if;
 if prior.id is not null then
   update hae_private.readings set source=r.source,at=r.at,ends=r."end",local_date=day_key,value=r.value,unit=r.unit,stage=r.stage,revision=revision+1,imported_at=clock_timestamp() where id=prior.id returning id,revision into reading,rev; c:=c+1;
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

grant health_os_hae to postgres;
grant create on schema public to health_os_hae;
create or replace function public.hae_commit(p_digest text,p_rows jsonb) returns void language plpgsql security definer set search_path='' as $$
begin perform hae_private.process(p_digest,p_rows,null); end$$;

create function public.hae_review(p_id uuid,p_accept boolean) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=public.health_os_v2_routine_caller_id(); item hae_private.reviews; digest_value text;
begin
 perform set_config('hae.owner',u::text,true);
 perform pg_advisory_xact_lock(hashtextextended(u::text,419));
 select * into item from hae_private.reviews where id=p_id and owner=u;
 if not found or p_accept is null then raise sqlstate 'PT409' using message='STALE_REVIEW'; end if;
 if not p_accept then delete from hae_private.reviews where id=p_id; return; end if;
 select digest into strict digest_value from hae_private.tokens where id=item.access_id and owner=u;
 perform hae_private.process(digest_value,item.packet,p_id);
end$$;

create or replace function public.hae_status() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=public.health_os_v2_routine_caller_id();
begin
 perform set_config('hae.owner',u::text,true);
 return jsonb_build_object(
 'streams',coalesce((select jsonb_agg(jsonb_build_object('family',family,'source',source,'kind',kind,'zone',zone,'since',switched_on) order by family) from hae_private.streams where owner=u),'[]'),
 'tokens',coalesce((select jsonb_agg(jsonb_build_object('id',id,'expires',expires,'scopes',scopes,'kind',kind,'zone',zone,'version',version,'source',source,'failed_at',failed_at,'failed_status',failed_status,'failed_reason',failed_reason,'synced',synced_at,'revoked',revoked is not null,'active',revoked is null and expires>now()) order by created desc) from hae_private.tokens where owner=u),'[]'),
 'runs',coalesce((select jsonb_agg(jsonb_build_object('at',finished,'access',access_id,'added',added,'corrected',corrected,'repeated',repeated) order by id desc) from hae_private.runs where owner=u),'[]'),
 'failures',coalesce((select jsonb_agg(jsonb_build_object('at',at,'access',access_id,'status',status,'reason',reason) order by at desc) from hae_private.failures where owner=u),'[]'),
 'reviews',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'access',q.access_id,'at',q.created,'changes',q.changes,'size',jsonb_array_length(q.packet)) order by q.created desc) from hae_private.reviews q join hae_private.tokens t on t.id=q.access_id where q.owner=u and t.owner=u and q.created>now()-interval '48 hours' and t.expires>now() and t.revoked is null),'[]'));
end$$;
revoke all on function hae_private.process(text,jsonb,uuid),hae_private.token_event(),public.hae_review(uuid,boolean),public.hae_commit(text,jsonb),public.hae_status() from public,anon,authenticated,service_role;
grant execute on function hae_private.process(text,jsonb,uuid),hae_private.token_event() to health_os_hae;
grant execute on function public.hae_review(uuid,boolean),public.hae_status() to authenticated;
grant execute on function public.hae_commit(text,jsonb) to service_role;
alter function public.hae_review(uuid,boolean) owner to health_os_hae;
revoke create on schema public from health_os_hae;
revoke health_os_hae from postgres;
notify pgrst,'reload schema';
