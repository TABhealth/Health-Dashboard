-- Module 1.3.2: local MOCK only. No backfill, no existing account/data mutation.
create role health_os_import_rpc nologin noinherit nobypassrls;
create schema imports_private;
revoke all on schema imports_private from public,anon,authenticated,service_role;
grant usage on schema imports_private,public to health_os_import_rpc;
grant execute on function public.health_os_v2_routine_caller_id() to health_os_import_rpc;
grant execute on function public.health_os_v2_is_valid_timezone(text) to health_os_import_rpc;

create table imports_private.connections (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 provider text not null check(provider='withings'), environment text not null check(environment='mock'),
 provider_user_id text not null check(provider_user_id ~ '^[1-9][0-9]{0,18}$'),
 enabled boolean not null default true, generation integer not null default 1 check(generation>0),
 cursor bigint not null default 0 check(cursor>=0), last_success_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(id,user_id), unique(user_id,provider,environment), unique(provider,environment,provider_user_id)
);
-- Empty encrypted-token envelope only. No plaintext column, public API or OAuth implementation.
create table imports_private.credentials (
 connection_id uuid primary key references imports_private.connections(id) on delete cascade,
 ciphertext bytea not null check(octet_length(ciphertext)>=16), nonce bytea not null check(octet_length(nonce)=12),
 key_version text not null check(length(key_version) between 1 and 100),
 token_generation integer not null check(token_generation>0), expires_at timestamptz not null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(key_version,nonce)
);
create table imports_private.jobs (
 id uuid primary key default gen_random_uuid(), connection_id uuid not null references imports_private.connections(id) on delete cascade,
 request_id uuid not null, connection_generation integer not null, since_cursor bigint not null,
 state text not null default 'queued' check(state in ('queued','running','retry','succeeded','failed')),
 next_offset integer not null default 0 check(next_offset between 0 and 1000000),
 page_revision integer not null default 0 check(page_revision>=0), watermark bigint,
 lease uuid, lease_until timestamptz, failures integer not null default 0 check(failures between 0 and 5),
 next_attempt_at timestamptz not null default now(), error_code text check(error_code in ('network','api','rate_limit','invalid','yield','disconnected')),
 imported_count integer not null default 0, review_count integer not null default 0,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(connection_id,request_id), check((lease is null)=(lease_until is null))
);
create unique index import_one_active_job on imports_private.jobs(connection_id) where state in ('queued','running','retry');
create index import_due_jobs on imports_private.jobs(next_attempt_at) where state in ('queued','running','retry');
create table imports_private.records (
 connection_id uuid not null, user_id uuid not null, external_id text not null check(external_id ~ '^[1-9][0-9]{0,18}$'),
 measurement_id uuid not null default gen_random_uuid(), revision integer not null default 0,
 source_modified bigint not null, source_created bigint not null, attribution integer not null,
 device_id text check(length(device_id) between 1 and 200), payload_hash text not null,
 disposition text not null check(disposition in ('accepted','quarantined')), issues text[] not null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 primary key(connection_id,external_id), unique(user_id,measurement_id),
 foreign key(connection_id,user_id) references imports_private.connections(id,user_id) on delete cascade
);
create table imports_private.page_receipts (
 job_id uuid not null references imports_private.jobs(id) on delete cascade,
 page_revision integer not null, payload_hash text not null, created_at timestamptz not null default now(),
 primary key(job_id,page_revision)
);
do $$ declare t text; begin
 foreach t in array array['connections','credentials','jobs','records','page_receipts'] loop
  execute format('alter table imports_private.%I enable row level security',t);
  execute format('revoke all on imports_private.%I from public,anon,authenticated,service_role',t);
  -- Worker role is not a table owner and cannot bypass RLS; no grants to API roles.
  execute format('grant select,insert,update,delete on imports_private.%I to health_os_import_rpc',t);
  execute format('create policy worker_only on imports_private.%I to health_os_import_rpc using (true) with check (true)',t);
 end loop;
end $$;
-- Body history remains append-only, including for the worker. Settings are never granted.
grant select on public.body_metric_definitions to health_os_import_rpc;
create policy import_catalog_read on public.body_metric_definitions for select to health_os_import_rpc using(true);
grant select,insert on public.body_measurement_versions,public.body_measurement_values to health_os_import_rpc;
create policy import_history_read on public.body_measurement_versions for select to health_os_import_rpc
 using(source='withings' and exists(select 1 from imports_private.connections c where c.user_id=body_measurement_versions.user_id));
create policy import_history_insert on public.body_measurement_versions for insert to health_os_import_rpc
 with check(source='withings' and exists(select 1 from imports_private.connections c where c.user_id=body_measurement_versions.user_id and c.enabled));
create policy import_values_read on public.body_measurement_values for select to health_os_import_rpc
 using(exists(select 1 from public.body_measurement_versions m where m.id=version_id and m.user_id=body_measurement_values.user_id and m.source='withings'));
create policy import_values_insert on public.body_measurement_values for insert to health_os_import_rpc
 with check(exists(select 1 from public.body_measurement_versions m where m.id=version_id and m.user_id=body_measurement_values.user_id and m.source='withings'));

create function public.health_os_v2_import_connect_mock(p_user_id uuid,p_provider_user_id text)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 insert into imports_private.connections(user_id,provider,environment,provider_user_id)
 values(p_user_id,'withings','mock',p_provider_user_id) returning id into result;
 return result;
end $$;

create function public.health_os_v2_import_start(p_connection_id uuid,p_request_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare c imports_private.connections; result uuid;
begin
 select * into c from imports_private.connections where id=p_connection_id for update;
 if not found or not c.enabled or p_request_id is null then raise exception 'Connection unavailable' using errcode='22023'; end if;
 select id into result from imports_private.jobs where connection_id=c.id and request_id=p_request_id;
 if found then return result; end if;
 select id into result from imports_private.jobs where connection_id=c.id and state in ('queued','running','retry');
 if found then return result; end if;
 insert into imports_private.jobs(connection_id,request_id,connection_generation,since_cursor)
 values(c.id,p_request_id,c.generation,greatest(0,c.cursor-300)) returning id into result;
 return result;
end $$;

create function public.health_os_v2_import_claim(p_job_id uuid,p_lease uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c imports_private.connections; j imports_private.jobs;
begin
 select c0.* into c from imports_private.connections c0 join imports_private.jobs j0 on j0.connection_id=c0.id where j0.id=p_job_id for update of c0;
 select * into j from imports_private.jobs where id=p_job_id for update;
 if j.id is null or not c.enabled or c.generation<>j.connection_generation or p_lease is null
  or j.state in ('succeeded','failed') or j.next_attempt_at>now() then raise exception 'Job unavailable' using errcode='40001'; end if;
 if j.lease_until>now() and j.lease is distinct from p_lease then raise exception 'Lease conflict' using errcode='40001'; end if;
 update imports_private.jobs set state='running',lease=p_lease,lease_until=now()+interval '90 seconds',updated_at=now() where id=j.id;
 return jsonb_build_object('provider',c.provider,'environment',c.environment,'offset',j.next_offset,'since',j.since_cursor,'revision',j.page_revision);
end $$;

create function public.health_os_v2_import_page(p_job_id uuid,p_lease uuid,p_revision integer,p_offset integer,p_next_offset integer,p_watermark bigint,p_records jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare c imports_private.connections; j imports_private.jobs; rec jsonb; prior imports_private.records;
 h text; receipt text; canonical jsonb; v jsonb; def public.body_metric_definitions;
 mid uuid; version_id uuid; rev integer; ext text; modified bigint; created bigint; measured timestamptz;
 accepted boolean; issue text; issues text[]; total integer:=0; reviews integer:=0; seen text[]:='{}'; rowhash text;
begin
 if p_revision is null or p_offset is null or p_watermark is null or p_watermark<0 or p_watermark>extract(epoch from now())+300
  or p_records is null or jsonb_typeof(p_records)<>'array' or jsonb_array_length(p_records)>100
  or (p_next_offset is not null and (p_next_offset<=p_offset or p_next_offset>1000000)) then raise exception 'Invalid page' using errcode='22023'; end if;
 h:=encode(sha256(convert_to(jsonb_build_array(p_offset,p_next_offset,p_watermark,p_records)::text,'UTF8')),'hex');
 select c0.* into c from imports_private.connections c0 join imports_private.jobs j0 on j0.connection_id=c0.id where j0.id=p_job_id for update of c0;
 select * into j from imports_private.jobs where id=p_job_id for update;
 if j.id is null or not c.enabled or c.generation<>j.connection_generation then raise exception 'Connection unavailable' using errcode='40001'; end if;
 select payload_hash into receipt from imports_private.page_receipts where job_id=j.id and page_revision=p_revision;
 if found then
  if receipt<>h then raise exception 'Changed replay' using errcode='22023'; end if;
  return;
 end if;
 if j.state<>'running' or j.lease is distinct from p_lease or j.lease_until<=now() or j.page_revision<>p_revision or j.next_offset<>p_offset then raise exception 'Stale worker' using errcode='40001'; end if;
 if p_watermark < j.since_cursor then raise exception 'Invalid watermark' using errcode='22023'; end if;
 for rec in select value from jsonb_array_elements(p_records) loop
  ext:=rec->>'external_id'; modified:=(rec->>'source_modified')::bigint; created:=(rec->>'source_created')::bigint;
  measured:=(rec->>'measured_at')::timestamptz;
  if ext is null or ext!~'^[1-9][0-9]{0,18}$' or ext=any(seen) or modified is null or created is null or created<0 or modified<created
   or modified>extract(epoch from now())+300 or measured is null or measured<'1900-01-01'::timestamptz or measured>now()+interval '5 minutes'
   or not coalesce(public.health_os_v2_is_valid_timezone(rec->>'timezone'),false)
   or rec->>'disposition' not in ('accepted','quarantined') or rec->>'disposition' is null
   or jsonb_typeof(rec->'values') is distinct from 'array' or jsonb_typeof(rec->'issues') is distinct from 'array'
   or jsonb_array_length(rec->'issues')>20 or length(rec->>'device')>200 or length(rec->>'device_id')>200
   or rec->>'attribution' is null then raise exception 'Invalid record' using errcode='22023'; end if;
  seen:=array_append(seen,ext); issues:='{}';
  for issue in select jsonb_array_elements_text(rec->'issues') loop
   if issue not in ('not_measurement','ambiguous_source','invalid_value','missing_weight','unconfirmed_metric','unknown_metric','unknown_device') then raise exception 'Invalid issue' using errcode='22023'; end if;
   issues:=array_append(issues,issue);
  end loop;
  accepted:=rec->>'disposition'='accepted';
  if accepted then
   if (rec->>'attribution')::integer not in (0,8) or jsonb_array_length(rec->'values') not between 1 and 8
    or (select count(*) from jsonb_array_elements(rec->'values') x where x->>'metric_code'='weight')<>1
    or (select count(distinct x->>'metric_code') from jsonb_array_elements(rec->'values') x)<>jsonb_array_length(rec->'values') then raise exception 'Invalid accepted group' using errcode='22023'; end if;
   for v in select value from jsonb_array_elements(rec->'values') loop
    if v->>'metric_code' not in ('weight','fat_free_mass','body_fat_percent','fat_mass','scale_heart_rate','muscle_mass','water_mass','bone_mass')
     or v->>'metric_code' is null then raise exception 'Unsupported metric' using errcode='22023'; end if;
    select * into def from public.body_metric_definitions where code=v->>'metric_code';
    if v->>'value' is null or (v->>'value')::numeric='NaN'::numeric or (v->>'value')::numeric<>round((v->>'value')::numeric,4)
     or (v->>'value')::numeric>def.maximum or (v->>'value')::numeric<def.minimum or (not def.minimum_inclusive and (v->>'value')::numeric=def.minimum)
     or v->>'value_kind' is distinct from (case when def.code in ('weight','scale_heart_rate') then 'measured' else 'estimated' end)
     or (def.code='scale_heart_rate' and coalesce(rec->>'device','') not in ('Body Smart','Body','Body+','Body Cardio','Body Comp','Body Scan','Smart Body Analyzer','Withings WBS01','WS30')) then raise exception 'Invalid metric' using errcode='22023'; end if;
   end loop;
  elsif jsonb_array_length(rec->'values')<>0 or cardinality(issues)=0 then raise exception 'Invalid quarantine' using errcode='22023'; end if;
  -- Canonical order makes reordered equal values idempotent. No processing timestamp in hash.
  canonical:=jsonb_set(rec,'{values}',coalesce((select jsonb_agg(x order by x->>'metric_code') from jsonb_array_elements(rec->'values') x),'[]'::jsonb));
  rowhash:=encode(sha256(convert_to(canonical::text,'UTF8')),'hex');
  select * into prior from imports_private.records where connection_id=c.id and external_id=ext for update;
  if found then
   if modified<prior.source_modified then continue; end if;
   if modified=prior.source_modified and rowhash<>prior.payload_hash then raise exception 'Conflicting source revision' using errcode='40001'; end if;
   if rowhash=prior.payload_hash then continue; end if;
   if prior.revision>0 and not accepted then raise exception 'Existing import needs review' using errcode='40001'; end if;
   mid:=prior.measurement_id; rev:=prior.revision;
  else mid:=gen_random_uuid(); rev:=0;
  end if;
  if accepted then
   rev:=rev+1;
   insert into public.body_measurement_versions(user_id,measurement_id,revision,client_request_id,measured_at,local_date,timezone,source,device,external_id,imported_at)
    values(c.user_id,mid,rev,gen_random_uuid(),measured,(measured at time zone (rec->>'timezone'))::date,rec->>'timezone','withings',nullif(rec->>'device',''),'withings:'||c.provider_user_id||':'||ext,now()) returning id into version_id;
   for v in select value from jsonb_array_elements(rec->'values') loop
    select * into def from public.body_metric_definitions where code=v->>'metric_code';
    insert into public.body_measurement_values(user_id,version_id,metric_code,unit,value,value_kind)
      values(c.user_id,version_id,def.code,def.unit,(v->>'value')::numeric,v->>'value_kind');
   end loop;
   total:=total+1;
  end if;
  if cardinality(issues)>0 then reviews:=reviews+1; end if;
  insert into imports_private.records(connection_id,user_id,external_id,measurement_id,revision,source_modified,source_created,attribution,device_id,payload_hash,disposition,issues)
   values(c.id,c.user_id,ext,mid,rev,modified,created,(rec->>'attribution')::integer,nullif(rec->>'device_id',''),rowhash,rec->>'disposition',issues)
   on conflict(connection_id,external_id) do update set revision=excluded.revision,source_modified=excluded.source_modified,source_created=excluded.source_created,attribution=excluded.attribution,
    device_id=excluded.device_id,payload_hash=excluded.payload_hash,disposition=excluded.disposition,issues=excluded.issues,updated_at=now();
 end loop;
 insert into imports_private.page_receipts(job_id,page_revision,payload_hash) values(j.id,p_revision,h);
 update imports_private.jobs set page_revision=page_revision+1,next_offset=coalesce(p_next_offset,next_offset),watermark=least(coalesce(watermark,p_watermark),p_watermark),
  imported_count=imported_count+total,review_count=review_count+reviews,updated_at=now(),
  state=case when p_next_offset is null then 'succeeded' else 'running' end,
  lease=case when p_next_offset is null then null else lease end,lease_until=case when p_next_offset is null then null else lease_until end
  where id=j.id;
 if p_next_offset is null then
  update imports_private.connections set cursor=greatest(cursor,least(coalesce(j.watermark,p_watermark),p_watermark)),last_success_at=now(),updated_at=now() where id=c.id;
 end if;
end $$;

create function public.health_os_v2_import_retry(p_job_id uuid,p_lease uuid,p_error text,p_delay integer)
returns void language plpgsql security definer set search_path='' as $$
declare j imports_private.jobs;
begin
 select * into j from imports_private.jobs where id=p_job_id for update;
 if j.id is null or j.state<>'running' or j.lease is distinct from p_lease or j.lease_until<=now() then raise exception 'Stale worker' using errcode='40001'; end if;
 if p_error is null or p_error not in ('network','api','rate_limit','invalid','yield') or p_delay is null or p_delay not between 0 and 86400 then raise exception 'Invalid retry' using errcode='22023'; end if;
 update imports_private.jobs set failures=least(5,failures+case when p_error='yield' then 0 else 1 end),
  state=case when p_error='invalid' or (p_error<>'yield' and failures>=4) then 'failed' else 'retry' end,
  error_code=p_error,next_attempt_at=now()+make_interval(secs=>p_delay),lease=null,lease_until=null,updated_at=now() where id=j.id;
end $$;

create function public.health_os_v2_import_disconnect(p_connection_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from imports_private.connections where id=p_connection_id for update;
 update imports_private.connections set enabled=false,generation=generation+1,updated_at=now() where id=p_connection_id;
 update imports_private.jobs set state='failed',error_code='disconnected',lease=null,lease_until=null,updated_at=now() where connection_id=p_connection_id and state in ('queued','running','retry');
 delete from imports_private.credentials where connection_id=p_connection_id;
end $$;

create function public.health_os_v2_import_status()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('provider',c.provider,'environment',c.environment,'enabled',c.enabled,'last_success_at',c.last_success_at,
 'state',j.state,'imported_count',j.imported_count,'review_count',j.review_count,'error_code',j.error_code)),'[]'::jsonb)
 from imports_private.connections c left join lateral(select * from imports_private.jobs where connection_id=c.id order by created_at desc,id desc limit 1) j on true
 where c.user_id=public.health_os_v2_routine_caller_id()
$$;

-- Explicit privilege boundary, including restrictive cloud-like defaults. No API-table grants.
grant create on schema public to health_os_import_rpc;
do $$ declare f record; begin
 execute format('grant health_os_import_rpc to %I',current_user);
 for f in select p.oid::regprocedure as signature,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname in ('health_os_v2_import_connect_mock','health_os_v2_import_start','health_os_v2_import_claim','health_os_v2_import_page','health_os_v2_import_retry','health_os_v2_import_disconnect','health_os_v2_import_status') loop
  execute format('alter function %s owner to health_os_import_rpc',f.signature);
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
  execute format('grant execute on function %s to %I',f.signature,case when f.proname='health_os_v2_import_status' then 'authenticated' else 'service_role' end);
 end loop;
 execute format('revoke health_os_import_rpc from %I',current_user);
end $$;
revoke create on schema public from health_os_import_rpc;
