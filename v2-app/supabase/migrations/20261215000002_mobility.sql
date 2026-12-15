-- Independent append-only revisions. No backfill or changes to existing activities.
create table public.mobility_exercises(
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 id uuid not null, revision int not null check(revision>0),
 name text not null check(length(trim(name)) between 1 and 100),
 region text not null check(length(trim(region)) between 1 and 60),
 category text not null check(category in ('Dehnung','Mobilität','Haltung')),
 instruction text not null check(length(trim(instruction)) between 1 and 800),
 created_at timestamptz not null default now(), primary key(user_id,id,revision)
);
create table public.mobility_programs(
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 id uuid not null, revision int not null check(revision>0),
 name text not null check(length(trim(name)) between 1 and 100),
 starts_on date not null default current_date, timezone text not null default 'UTC',
 weekdays smallint[] not null check(cardinality(weekdays)<=7 and weekdays <@ array[1,2,3,4,5,6,7]::smallint[]),
 steps jsonb not null check(jsonb_typeof(steps)='array' and jsonb_array_length(steps) between 1 and 100),
 created_at timestamptz not null default now(), primary key(user_id,id,revision)
);
create table public.mobility_sessions(
 user_id uuid not null default auth.uid(), id uuid not null, revision int not null check(revision>0),
 program_id uuid not null, program_revision int not null,
 local_date date not null check(isfinite(local_date) and local_date>=date '1900-01-01'), timezone text not null default 'UTC',
 seconds integer not null check(seconds between 1 and 86400),
 skipped smallint[] not null default '{}', deleted boolean not null default false,
 created_at timestamptz not null default now(), primary key(user_id,id,revision),
 foreign key(user_id,program_id,program_revision) references public.mobility_programs on delete cascade
);
create index mobility_day on public.mobility_sessions(user_id,local_date);
create index mobility_program_link on public.mobility_sessions(user_id,program_id,program_revision);

create function public.check_mobility() returns trigger language plpgsql set search_path='' as $$
declare last_revision int; zone text; today date; item jsonb; previous public.mobility_sessions; n int;
begin
 if new.user_id is distinct from auth.uid() or not public.health_os_mfa_ok() then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended('mobility'||new.user_id::text,0));
 execute format('select max(revision) from public.%I where user_id=$1 and id=$2',tg_table_name)
 into last_revision using new.user_id,new.id;
 if new.revision<>coalesce(last_revision,0)+1 then raise exception 'STALE' using errcode='40001'; end if;
 if tg_table_name='mobility_exercises' then return new; end if;
 select timezone into strict zone from public.profiles where id=new.user_id;
 today:=(now() at time zone zone)::date;
 new.timezone:=zone;
 if tg_table_name='mobility_programs' then
  new.starts_on:=today;
  if exists(select from public.mobility_programs where user_id=new.user_id and id=new.id and starts_on>today)
    or cardinality(new.weekdays)<>(select count(distinct d) from unnest(new.weekdays) d) or array_ndims(new.weekdays)>1
  then raise exception 'CALENDAR' using errcode='22023';end if;
  for item in select value from jsonb_array_elements(new.steps) loop
   if jsonb_typeof(item) is distinct from 'object' or item-array['exercise','seconds','reps']<>'{}'::jsonb
    or jsonb_typeof(item->'exercise') is distinct from 'string'
    or jsonb_typeof(item->'seconds') is distinct from 'number' or (item->>'seconds')::numeric not between 1 and 3600 or (item->>'seconds') !~ '^[0-9]+$'
    or jsonb_typeof(item->'reps') is distinct from 'number' or (item->>'reps')::numeric not between 1 and 999 or (item->>'reps') !~ '^[0-9]+$'
   then raise exception 'STEP' using errcode='23514';end if;
   if item->>'exercise' not in ('neck','chin','wall','shoulders','chest','cat','rotation','hips','ankles','calves','balance','pelvis')
    and not exists(select from public.mobility_exercises where user_id=new.user_id and id::text=item->>'exercise')
   then raise exception 'EXERCISE' using errcode='23514';end if;
  end loop;
 else
  select * into previous from public.mobility_sessions where user_id=new.user_id and id=new.id and revision=last_revision;
  if previous.deleted or (new.deleted and last_revision is null) then raise exception 'DELETED' using errcode='22023';end if;
  if new.local_date=previous.local_date then new.timezone:=previous.timezone;
  elsif new.local_date>today then raise exception 'FUTURE' using errcode='22023';end if;
  select jsonb_array_length(steps) into n from public.mobility_programs where user_id=new.user_id and id=new.program_id and revision=new.program_revision;
  if n is null or cardinality(new.skipped)>=n or array_ndims(new.skipped)>1 or cardinality(new.skipped)<>(select count(distinct i) from unnest(new.skipped) i where i>=0 and i<n)
  then raise exception 'PROGRAM' using errcode='23514';end if;
 end if;
 return new;
end$$;
revoke all on function public.check_mobility() from public,anon,authenticated,service_role;
do $$
declare t text;
begin
 foreach t in array array['mobility_exercises','mobility_programs','mobility_sessions'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy owner_only on public.%I to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
  execute format('create policy health_mfa on public.%I as restrictive for all to authenticated using((select public.health_os_mfa_ok())) with check((select public.health_os_mfa_ok()))',t);
  execute format('create trigger validate_mobility before insert on public.%I for each row execute function public.check_mobility()',t);
 end loop;
end$$;
grant insert(id,revision,name,region,category,instruction) on public.mobility_exercises to authenticated;
grant insert(id,revision,name,weekdays,steps) on public.mobility_programs to authenticated;
grant insert(id,revision,program_id,program_revision,seconds,local_date,deleted,skipped) on public.mobility_sessions to authenticated;

create function public.mobility_snapshot(p_start date default null,p_end date default null) returns jsonb
language sql stable security invoker set search_path='' as $$
with latest as (select distinct on(id) * from public.mobility_sessions where user_id=auth.uid() order by id,revision desc)
select jsonb_build_object(
 'exercises',case when p_start is null then coalesce((select jsonb_agg(x) from (select distinct on(id) * from public.mobility_exercises where user_id=auth.uid() order by id,revision desc)x),'[]') else '[]'::jsonb end,
 'programs',coalesce((select jsonb_agg(case when p_start is null then to_jsonb(p) else to_jsonb(p)-'steps' end) from public.mobility_programs p where user_id=auth.uid() and (p_end is null or starts_on<=p_end)),'[]'),
 'sessions',coalesce((select jsonb_agg(s) from latest s where not deleted and (p_start is null or local_date>=p_start) and (p_end is null or local_date<=p_end)),'[]'))
$$;
revoke all on function public.mobility_snapshot(date,date) from public,anon,authenticated,service_role;
grant execute on function public.mobility_snapshot(date,date) to authenticated;
