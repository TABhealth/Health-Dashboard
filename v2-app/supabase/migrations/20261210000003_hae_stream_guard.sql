-- Compact stream registry also locks the source contract for optional workout and sleep fields.
create table hae_private.streams (
 owner uuid not null references auth.users on delete cascade, family text not null,
 source text not null, kind text not null, zone text not null, primary key(owner,family)
);
create table hae_private.superseded (
 owner uuid not null references auth.users on delete cascade,
 reading uuid not null references hae_private.readings on delete cascade,
 fingerprint bytea not null, primary key(reading,fingerprint)
);
alter table hae_private.streams enable row level security;
alter table hae_private.superseded enable row level security;
revoke all on hae_private.streams,hae_private.superseded from public,anon,authenticated,service_role;
grant select,insert on hae_private.streams,hae_private.superseded to health_os_hae;
create policy hae_stream on hae_private.streams to health_os_hae using(owner=nullif(current_setting('hae.owner',true),'')::uuid) with check(owner=nullif(current_setting('hae.owner',true),'')::uuid);
create policy hae_previous on hae_private.superseded to health_os_hae using(owner=nullif(current_setting('hae.owner',true),'')::uuid) with check(owner=nullif(current_setting('hae.owner',true),'')::uuid);
create function hae_private.family(metric text) returns text language sql immutable set search_path='' as $$
 select case when starts_with(metric,'workout_') then 'workout' when starts_with(metric,'sleep_analysis') then 'sleep_analysis' else metric end
$$;
insert into hae_private.streams select distinct owner,hae_private.family(metric),source,kind,zone from hae_private.readings;
create function hae_private.fingerprint(r hae_private.readings) returns bytea language sql stable set search_path='' as $$
 select sha256(convert_to(jsonb_build_array(extract(epoch from r.at),extract(epoch from r.ends),trim_scale(r.value),r.unit,r.stage)::text,'UTF8'))
$$;
create function hae_private.protect_reading() returns trigger language plpgsql security invoker set search_path='' as $$
declare family_name text:=hae_private.family(new.metric);
begin
 if tg_op='INSERT' then
 insert into hae_private.streams values(new.owner,family_name,new.source,new.kind,new.zone) on conflict do nothing;
 if not exists(select from hae_private.streams s where s.owner=new.owner and s.family=family_name and (s.source,s.kind,s.zone)=(new.source,new.kind,new.zone)) then raise sqlstate 'PT409' using message='SOURCE_CONFLICT'; end if;
 else
 if exists(select from hae_private.superseded where reading=new.id and fingerprint=hae_private.fingerprint(new)) then raise sqlstate 'PT409' using message='SUPERSEDED_VALUE'; end if;
 insert into hae_private.superseded values(new.owner,new.id,hae_private.fingerprint(old));
 end if;
 return new;
end$$;
revoke all on function hae_private.family(text),hae_private.fingerprint(hae_private.readings),hae_private.protect_reading() from public,anon,authenticated,service_role;
grant execute on function hae_private.family(text),hae_private.fingerprint(hae_private.readings),hae_private.protect_reading() to health_os_hae;
create trigger hae_guard before insert or update on hae_private.readings for each row execute function hae_private.protect_reading();
-- Per-stream indexed lookup replaces repeated scans of historical measurements.
grant health_os_hae to postgres;
grant create on schema public to health_os_hae;
do $$
declare original text:=pg_get_functiondef('public.hae_commit(text,jsonb)'::regprocedure);
begin
 execute replace(original,'from hae_private.readings where owner=t.owner and metric=r.metric and (source<>r.source or kind<>r.kind or zone<>t.zone)) then raise exception ''SOURCE_CONFLICT''','from hae_private.streams where owner=t.owner and family=hae_private.family(r.metric) and (source<>r.source or kind<>r.kind or zone<>t.zone)) then raise sqlstate ''PT409'' using message=''SOURCE_CONFLICT''');
end$$;
revoke create on schema public from health_os_hae;
revoke health_os_hae from postgres;
