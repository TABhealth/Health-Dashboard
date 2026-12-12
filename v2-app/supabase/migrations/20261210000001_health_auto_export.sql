-- New private records only. No backfill or changes to existing measurements.
create schema hae_private;
create role health_os_hae nologin noinherit nobypassrls;
revoke all on schema hae_private from public, anon, authenticated, service_role;
grant usage on schema hae_private, public, auth to health_os_hae;
grant execute on function auth.uid(), public.health_os_v2_is_valid_timezone(text) to health_os_hae;
create table hae_private.tokens (
 id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users on delete cascade,
 digest text unique not null check(digest ~ '^[0-9a-f]{64}$'),
 source text not null check(length(trim(source)) between 1 and 200),
 zone text not null check(public.health_os_v2_is_valid_timezone(zone)),
 version smallint not null check(version in (1,2)), kind text not null check(kind in ('sample','aggregate')),
 created timestamptz not null default now(), expires timestamptz not null default now()+interval '90 days', revoked timestamptz
);
create table hae_private.readings (
 id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users on delete cascade,
 metric text not null check(length(metric) between 1 and 100), identity text not null check(length(identity) between 1 and 200),
 source text not null, kind text not null, at timestamptz not null, zone text not null, local_date date not null,
 ends timestamptz, value numeric not null check(value >= 0 and value < 1e12), unit text not null,
 stage text, revision integer not null default 1, imported_at timestamptz not null default now(),
 unique(owner,metric,identity),check(ends is null or ends >= at)
);
create table hae_private.runs (
 id bigint generated always as identity primary key, owner uuid not null references auth.users on delete cascade,
 finished timestamptz not null default now(), added integer not null, corrected integer not null, repeated integer not null
);
create index on hae_private.runs(owner,id desc);
do $$
declare t text;
begin
 foreach t in array array['tokens','readings','runs'] loop
 execute format('alter table hae_private.%I enable row level security',t);
 execute format('revoke all on hae_private.%I from public, anon, authenticated, service_role',t);
 execute format('create policy hae_owner on hae_private.%I to health_os_hae using (owner = nullif(current_setting(''hae.owner'',true),'''')::uuid) with check (owner = nullif(current_setting(''hae.owner'',true),'''')::uuid)',t);
 end loop;
end$$;
create policy token_lookup on hae_private.tokens for select to health_os_hae using(digest=current_setting('hae.digest',true));
grant select,insert on hae_private.tokens,hae_private.readings,hae_private.runs to health_os_hae;
grant update(revoked) on hae_private.tokens to health_os_hae;
grant update(at,ends,local_date,value,unit,stage,revision,imported_at) on hae_private.readings to health_os_hae;
grant delete on hae_private.runs to health_os_hae;
grant insert,select on public.body_measurement_versions,public.body_measurement_values to health_os_hae;
create policy hae_body_insert on public.body_measurement_versions for insert to health_os_hae with check(user_id=nullif(current_setting('hae.owner',true),'')::uuid and source='apple_health');
create policy hae_body_read on public.body_measurement_versions for select to health_os_hae using(user_id=nullif(current_setting('hae.owner',true),'')::uuid and source='apple_health');
create policy hae_value_insert on public.body_measurement_values for insert to health_os_hae with check(user_id=nullif(current_setting('hae.owner',true),'')::uuid and exists(select from public.body_measurement_versions b where b.id=version_id));
create function public.hae_issue(p_digest text,p_source text,p_zone text,p_version integer,p_kind text) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 perform set_config('hae.owner',auth.uid()::text,true);
 insert into hae_private.tokens(owner,digest,source,zone,version,kind) values(auth.uid(),p_digest,p_source,p_zone,p_version,p_kind) returning id into result;
 return result;
end$$;
create function public.hae_revoke(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform set_config('hae.owner',auth.uid()::text,true);
 update hae_private.tokens set revoked=coalesce(revoked,now()) where id=p_id and owner=auth.uid();
 if not found then raise exception 'UNKNOWN_TOKEN'; end if;
end$$;
create function public.hae_status() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform set_config('hae.owner',auth.uid()::text,true);
 return jsonb_build_object('tokens',coalesce((select jsonb_agg(jsonb_build_object('id',id,'source',source,'active',revoked is null and expires>now()) order by created desc) from hae_private.tokens where owner=auth.uid()),'[]'::jsonb),
 'runs',coalesce((select jsonb_agg(jsonb_build_object('at',finished,'added',added,'corrected',corrected,'repeated',repeated) order by id desc) from hae_private.runs where owner=auth.uid()),'[]'::jsonb));
end$$;
create function public.hae_lookup(p_digest text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform set_config('hae.digest',p_digest,true);
 return (select jsonb_build_object('owner',owner,'source',source,'version',version,'kind',kind,'timezone',zone) from hae_private.tokens where digest=p_digest and revoked is null and expires>clock_timestamp());
end$$;
create function public.hae_commit(p_digest text,p_rows jsonb) returns void language plpgsql security definer set search_path='' as $$
declare t hae_private.tokens; r record; prior hae_private.readings; reading uuid; rev integer; body_code text; body_id uuid;
 n integer:=0; c integer:=0; d integer:=0; ident text;
begin
 perform set_config('hae.digest',p_digest,true);
 select * into t from hae_private.tokens where digest=p_digest;
 if t.id is null then raise exception 'INVALID_TOKEN'; end if;
 perform set_config('hae.owner',t.owner::text,true);
 perform pg_advisory_xact_lock(hashtextextended(t.owner::text,419));
 perform 1 from hae_private.tokens where id=t.id and revoked is null and expires>clock_timestamp() for share;
 if not found then raise exception 'INVALID_TOKEN'; end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 10000 then raise exception 'INVALID_BATCH'; end if;
 for r in select * from jsonb_to_recordset(p_rows) as x(metric text,source text,at timestamptz,"end" timestamptz,value numeric,unit text,kind text,stage text,external_id text) loop
 if r.source is distinct from t.source or r.kind is distinct from t.kind then raise exception 'SOURCE_CONFLICT'; end if;
 if exists(select from hae_private.readings where owner=t.owner and metric=r.metric and (source<>r.source or kind<>r.kind or zone<>t.zone)) then raise exception 'SOURCE_CONFLICT'; end if;
 ident:=coalesce(r.external_id,extract(epoch from r.at)::text);
 select * into prior from hae_private.readings where owner=t.owner and metric=r.metric and identity=ident;
 if found then
 if (prior.at,prior.ends,prior.value,prior.unit,prior.stage) is not distinct from (r.at,r."end",r.value,r.unit,r.stage) then d:=d+1; continue; end if;
 update hae_private.readings set at=r.at,ends=r."end",local_date=(r.at at time zone t.zone)::date,value=r.value,unit=r.unit,stage=r.stage,revision=revision+1,imported_at=now() where id=prior.id returning id,revision into reading,rev; c:=c+1;
 else
 insert into hae_private.readings(owner,metric,identity,source,kind,at,zone,local_date,ends,value,unit,stage)
 values(t.owner,r.metric,ident,r.source,r.kind,r.at,t.zone,(r.at at time zone t.zone)::date,r."end",r.value,r.unit,r.stage) returning id,revision into reading,rev; n:=n+1;
 end if;
 body_code:=case r.metric when 'weight' then 'weight' when 'body_fat_percentage' then 'body_fat_percent' when 'lean_body_mass' then 'fat_free_mass' end;
 if body_code is not null and t.kind='sample' then
 insert into public.body_measurement_versions(user_id,measurement_id,revision,client_request_id,measured_at,local_date,timezone,source,device,external_id,imported_at)
 values(t.owner,reading,rev,gen_random_uuid(),r.at,(r.at at time zone t.zone)::date,t.zone,'apple_health',t.source,reading::text,now()) returning id into body_id;
 insert into public.body_measurement_values(user_id,version_id,metric_code,unit,value,value_kind) values(t.owner,body_id,body_code,r.unit,r.value,'measured');
 end if;
 end loop;
 insert into hae_private.runs(owner,added,corrected,repeated) values(t.owner,n,c,d);
 delete from hae_private.runs where owner=t.owner and id in (select id from hae_private.runs where owner=t.owner order by id desc offset 100);
end$$;
grant health_os_hae to postgres;
grant create on schema public to health_os_hae;
do $$
declare f regprocedure;
begin
 for f in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('hae_issue','hae_revoke','hae_status','hae_lookup','hae_commit') loop
 execute format('revoke all on function %s from public, anon, authenticated, service_role',f);
 execute format('grant execute on function %s to %I',f,case when f::text like '%hae_commit(%' or f::text like '%hae_lookup(%' then 'service_role' else 'authenticated' end);
 execute format('alter function %s owner to health_os_hae',f);
 end loop;
end$$;
revoke create on schema public from health_os_hae;

revoke health_os_hae from postgres;
