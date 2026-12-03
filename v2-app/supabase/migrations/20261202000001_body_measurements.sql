-- Module 1.1. New empty tables only; no V1 data, personal defaults or backfill.
create role health_os_body_rpc nologin noinherit nobypassrls;
grant usage on schema public, auth to health_os_body_rpc;
grant execute on function auth.uid() to health_os_body_rpc;
grant execute on function public.health_os_v2_is_valid_timezone(text) to health_os_body_rpc;

create table public.body_metric_definitions (
  code text primary key, unit text not null, minimum numeric not null,
  maximum numeric not null, minimum_inclusive boolean not null default false,
  unique(code,unit), check(minimum < maximum)
);
insert into public.body_metric_definitions(code,unit,minimum,maximum,minimum_inclusive) values
 ('weight','kg',0,1000,false),('body_fat_percent','%',0,100,true),
 ('fat_mass','kg',0,1000,true),('fat_free_mass','kg',0,1000,true),
 ('muscle_mass','kg',0,1000,true),('bone_mass','kg',0,1000,true),
 ('water_percent','%',0,100,true),('water_mass','kg',0,1000,true),
 ('visceral_fat_index','index',0,1000,true),('scale_heart_rate','bpm',0,400,false),
 ('basal_metabolic_rate','kcal/day',0,20000,false);

create table public.body_measurement_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measurement_id uuid not null, revision integer not null check(revision > 0),
  client_request_id uuid not null,
  measured_at timestamptz not null,
  local_date date not null, timezone text not null,
  source text not null check(source in ('manual','withings','apple_health','file_import','other')),
  device text check(length(device) between 1 and 200),
  external_id text check(length(external_id) between 1 and 250),
  imported_at timestamptz,
  notes text check(length(notes) <= 1000),
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id), unique(user_id,measurement_id,revision), unique(user_id,client_request_id),
  check(public.health_os_v2_is_valid_timezone(timezone)),
  check(local_date = (measured_at at time zone timezone)::date),
  check(measured_at >= '1900-01-01'::timestamptz),
  check((source='manual' and imported_at is null and external_id is null) or source<>'manual')
);
create index body_measurement_history on public.body_measurement_versions(user_id,measured_at desc,measurement_id,revision desc);
create index body_external_identity on public.body_measurement_versions(user_id,source,external_id) where external_id is not null;

create table public.body_measurement_values (
  user_id uuid not null references auth.users(id) on delete cascade,
  version_id uuid not null,
  metric_code text not null, unit text not null,
  value numeric(12,4) not null check(value <> 'NaN'::numeric),
  value_kind text not null check(value_kind in ('measured','estimated')),
  primary key(version_id,metric_code),
  foreign key(user_id,version_id) references public.body_measurement_versions(user_id,id) on delete cascade,
  foreign key(metric_code,unit) references public.body_metric_definitions(code,unit)
);
create index body_values_owner on public.body_measurement_values(user_id,version_id);

-- Normalized, versioned extension of user_settings: no duplicate current-state columns.
create table public.body_setting_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_settings(user_id) on delete cascade,
  revision integer not null check(revision>0), client_request_id uuid not null,
  height_cm numeric(6,2) check(height_cm>0 and height_cm<=300 and height_cm<>'NaN'::numeric),
  height_valid_from timestamptz not null,
  target_weight_kg numeric(8,4) check(target_weight_kg>0 and target_weight_kg<=1000 and target_weight_kg<>'NaN'::numeric),
  target_date date, start_date date,
  baseline_weight_kg numeric(8,4) check(baseline_weight_kg>0 and baseline_weight_kg<=1000 and baseline_weight_kg<>'NaN'::numeric),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(user_id,revision), unique(user_id,client_request_id),
  check(height_valid_from >= '1900-01-01'::timestamptz),
  check((target_weight_kg is null and target_date is null and start_date is null and baseline_weight_kg is null)
    or (target_weight_kg is not null and start_date is not null and baseline_weight_kg is not null
      and (target_date is null or target_date>=start_date)))
);

-- Even direct API writes cannot modify history or bypass the atomic write boundary.
do $$ declare t text; begin
 foreach t in array array['body_metric_definitions','body_measurement_versions','body_measurement_values','body_setting_versions'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select on public.%I to authenticated,health_os_body_rpc',t);
  if t='body_metric_definitions' then
   execute format('create policy body_catalog_read on public.%I for select to authenticated,health_os_body_rpc using (true)',t);
  else
   execute format('create policy body_owner_read on public.%I for select to authenticated,health_os_body_rpc using (user_id=(select auth.uid()))',t);
   execute format('grant insert on public.%I to health_os_body_rpc',t);
   execute format('create policy body_rpc_insert on public.%I for insert to health_os_body_rpc with check (user_id=(select auth.uid()))',t);
  end if;
 end loop;
end $$;

create function public.health_os_v2_save_body_measurement(
 p_measurement_id uuid, p_expected_revision integer, p_client_request_id uuid,
 p_measured_at timestamptz, p_timezone text, p_notes text, p_values jsonb,
 p_delete boolean default false
) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); previous public.body_measurement_versions; replay public.body_measurement_versions;
 result uuid; item record; definition public.body_metric_definitions; normalized jsonb;
begin
 if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_measurement_id is null or p_client_request_id is null or p_expected_revision is null or p_expected_revision<0
  or p_delete is null or p_measured_at is null or not public.health_os_v2_is_valid_timezone(p_timezone)
  or p_measured_at>now()+interval '5 minutes' or p_measured_at<'1900-01-01'::timestamptz
  or length(p_notes)>1000 or p_values is null or jsonb_typeof(p_values)<>'array' then
  raise exception 'Invalid body input' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('body:'||uid::text,0));
 select * into replay from public.body_measurement_versions where user_id=uid and client_request_id=p_client_request_id;
 if found then
  select coalesce(jsonb_agg(jsonb_build_object('metric_code',metric_code,'value',value,'value_kind',value_kind) order by metric_code),'[]'::jsonb)
   into normalized from public.body_measurement_values where version_id=replay.id and user_id=uid;
  if replay.measurement_id<>p_measurement_id or replay.revision<>p_expected_revision+1
   or replay.measured_at<>p_measured_at or replay.timezone<>p_timezone or replay.notes is distinct from nullif(btrim(p_notes),'')
   or replay.is_deleted<>p_delete or normalized<>(select coalesce(jsonb_agg(x order by x->>'metric_code'),'[]'::jsonb) from jsonb_array_elements(p_values) x) then
   raise exception 'Request reused with changed input' using errcode='22023'; end if;
  return replay.id;
 end if;
 select * into previous from public.body_measurement_versions where user_id=uid and measurement_id=p_measurement_id order by revision desc limit 1;
 if coalesce(previous.revision,0)<>p_expected_revision then raise exception 'Revision conflict' using errcode='40001'; end if;
 if previous.is_deleted or (p_delete and previous.id is null) then raise exception 'Measurement unavailable' using errcode='P0002'; end if;
 if previous.source is not null and previous.source<>'manual' then raise exception 'Manual records only' using errcode='42501'; end if;
 if p_delete then
  if p_values<>'[]'::jsonb then raise exception 'Invalid deletion' using errcode='22023'; end if;
 else
  if jsonb_array_length(p_values)<1 or jsonb_array_length(p_values)>11
   or not exists(select 1 from jsonb_array_elements(p_values) v where v->>'metric_code'='weight') then
   raise exception 'Weight required' using errcode='22023'; end if;
 end if;
 insert into public.body_measurement_versions(user_id,measurement_id,revision,client_request_id,measured_at,local_date,timezone,source,notes,is_deleted)
  values(uid,p_measurement_id,p_expected_revision+1,p_client_request_id,
   case when p_delete then previous.measured_at else p_measured_at end,
   case when p_delete then previous.local_date else (p_measured_at at time zone p_timezone)::date end,
   case when p_delete then previous.timezone else p_timezone end,'manual',nullif(btrim(p_notes),''),p_delete) returning id into result;
 for item in select * from jsonb_to_recordset(p_values) as x(metric_code text,value numeric,value_kind text) loop
  select * into definition from public.body_metric_definitions where code=item.metric_code;
  if definition.code is null or item.value is null or item.value='NaN'::numeric
   or item.value>definition.maximum or item.value<definition.minimum
   or (not definition.minimum_inclusive and item.value=definition.minimum)
   or item.value_kind is null or item.value_kind not in ('measured','estimated') then
   raise exception 'Invalid metric input' using errcode='22023'; end if;
  insert into public.body_measurement_values(user_id,version_id,metric_code,unit,value,value_kind)
   values(uid,result,item.metric_code,definition.unit,item.value,item.value_kind);
 end loop;
 return result;
end $$;

create function public.health_os_v2_save_body_settings(
 p_expected_revision integer, p_client_request_id uuid, p_height_cm numeric, p_height_valid_from timestamptz,
 p_target_weight_kg numeric, p_target_date date, p_start_date date, p_baseline_weight_kg numeric
) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); current_revision integer; replay public.body_setting_versions; result uuid;
begin
 if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_expected_revision is null or p_expected_revision<0 or p_client_request_id is null or p_height_valid_from is null
  or p_height_valid_from>now() then raise exception 'Invalid settings input' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('body:'||uid::text,0));
 select * into replay from public.body_setting_versions where user_id=uid and client_request_id=p_client_request_id;
 if found then
  if replay.revision<>p_expected_revision+1 or replay.height_cm is distinct from p_height_cm
   or replay.height_valid_from<>p_height_valid_from or replay.target_weight_kg is distinct from p_target_weight_kg
   or replay.target_date is distinct from p_target_date or replay.start_date is distinct from p_start_date
   or replay.baseline_weight_kg is distinct from p_baseline_weight_kg then
   raise exception 'Request reused with changed input' using errcode='22023'; end if;
  return replay.id;
 end if;
 select coalesce(max(revision),0) into current_revision from public.body_setting_versions where user_id=uid;
 if current_revision<>p_expected_revision then raise exception 'Revision conflict' using errcode='40001'; end if;
 insert into public.body_setting_versions(user_id,revision,client_request_id,height_cm,height_valid_from,target_weight_kg,target_date,start_date,baseline_weight_kg)
  values(uid,current_revision+1,p_client_request_id,p_height_cm,p_height_valid_from,p_target_weight_kg,p_target_date,p_start_date,p_baseline_weight_kg) returning id into result;
 return result;
end $$;

-- Narrow RPC owner; no LOGIN/BYPASSRLS, table ownership or membership for API roles.
revoke all on function public.health_os_v2_save_body_measurement(uuid,integer,uuid,timestamptz,text,text,jsonb,boolean) from public,anon,authenticated,service_role;
revoke all on function public.health_os_v2_save_body_settings(integer,uuid,numeric,timestamptz,numeric,date,date,numeric) from public,anon,authenticated,service_role;
grant execute on function public.health_os_v2_save_body_measurement(uuid,integer,uuid,timestamptz,text,text,jsonb,boolean),
 public.health_os_v2_save_body_settings(integer,uuid,numeric,timestamptz,numeric,date,date,numeric) to authenticated;
grant create on schema public to health_os_body_rpc;
do $$ begin execute format('grant health_os_body_rpc to %I',current_user); end $$;
alter function public.health_os_v2_save_body_measurement(uuid,integer,uuid,timestamptz,text,text,jsonb,boolean) owner to health_os_body_rpc;
alter function public.health_os_v2_save_body_settings(integer,uuid,numeric,timestamptz,numeric,date,date,numeric) owner to health_os_body_rpc;
do $$ begin execute format('revoke health_os_body_rpc from %I',current_user); end $$;
revoke create on schema public from health_os_body_rpc;

do $$ declare t text; r text; p text; begin
 foreach t in array array['body_metric_definitions','body_measurement_versions','body_measurement_values','body_setting_versions'] loop
  foreach r in array array['anon','authenticated'] loop
   foreach p in array array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN'] loop
    if has_table_privilege(r,('public.'||t)::regclass,p) then raise exception 'Unexpected effective body permission'; end if;
   end loop;
  end loop;
 end loop;
end $$;
