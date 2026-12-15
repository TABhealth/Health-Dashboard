-- Append-only plans and intake events. No changes to existing history.
create table public.supplement_versions(
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 supplement_id uuid not null default gen_random_uuid(),
 revision integer not null check(revision>0),
 starts_on date not null check(isfinite(starts_on) and starts_on>=date '1900-01-01'),
 name text not null check(length(btrim(name)) between 1 and 120),
 amount numeric not null check(amount>0 and amount<1000000),
 form text not null check(length(btrim(form)) between 1 and 50),
 ingredients jsonb not null check(jsonb_typeof(ingredients)='array' and jsonb_array_length(ingredients)>0),
 active boolean not null default true,
 created_at timestamptz not null default now(),
 primary key(user_id,supplement_id,revision)
);
create table public.supplement_intakes(
 user_id uuid not null default auth.uid(),
 supplement_id uuid not null,
 version integer not null,
 local_date date not null check(isfinite(local_date)),
 revision integer not null check(revision>0),
 status text not null check(status in ('taken','skipped','open')),
 created_at timestamptz not null default now(),
 primary key(user_id,supplement_id,local_date,revision),
 foreign key(user_id,supplement_id,version) references public.supplement_versions on delete cascade
);
create index supplement_day on public.supplement_intakes(user_id,local_date);
create function public.check_supplement() returns trigger language plpgsql set search_path='' as $$
declare today date; prev public.supplement_versions; part jsonb; last_rev int;
begin
 if new.user_id is distinct from auth.uid() or not public.health_os_mfa_ok() then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(new.user_id::text||new.supplement_id::text,0));
 select (now() at time zone timezone)::date into strict today from public.profiles where id=new.user_id;
 if tg_table_name='supplement_versions' then
  select * into prev from public.supplement_versions where user_id=new.user_id and supplement_id=new.supplement_id order by revision desc limit 1;
  if new.revision<>coalesce(prev.revision,0)+1 then raise exception 'STALE' using errcode='40001'; end if;
  if (new.revision=1 and not new.active) or (prev.revision is not null and
   (not prev.active or new.starts_on<today or new.starts_on<prev.starts_on or exists(
    select from public.supplement_intakes where user_id=new.user_id and supplement_id=new.supplement_id and local_date>=new.starts_on)))
  then raise exception 'HISTORY' using errcode='22023';end if;
  for part in select value from jsonb_array_elements(new.ingredients) loop
   if jsonb_typeof(part) is distinct from 'object' or part-array['name','dose','unit']<>'{}'::jsonb
    or jsonb_typeof(part->'name') is distinct from 'string' or length(trim(part->>'name')) not between 1 and 120
    or jsonb_typeof(part->'dose') is distinct from 'number' or (part->>'dose')::numeric not between 0.000000001 and 999999999
    or jsonb_typeof(part->'unit') is distinct from 'string' or length(trim(part->>'unit')) not between 1 and 24
   then raise exception 'INGREDIENT' using errcode='23514'; end if;
  end loop;
 else
  select * into prev from public.supplement_versions where user_id=new.user_id and supplement_id=new.supplement_id and starts_on<=new.local_date order by revision desc limit 1;
  if not found or not prev.active or new.local_date>today or new.version<>prev.revision then raise exception 'NOT_PLANNED' using errcode='22023';end if;
  select max(revision) into last_rev from public.supplement_intakes where user_id=new.user_id and supplement_id=new.supplement_id and local_date=new.local_date;
  if new.revision<>coalesce(last_rev,0)+1 then raise exception 'STALE' using errcode='40001';end if;
 end if;
 return new;
end$$;
revoke all on function public.check_supplement() from public,anon,authenticated,service_role;
alter table public.supplement_versions enable row level security;
revoke all on public.supplement_versions from public,anon,authenticated,service_role;
grant select,insert(supplement_id,revision,starts_on,name,amount,form,ingredients,active) on public.supplement_versions to authenticated;
create policy health_mfa on public.supplement_versions as restrictive for all to authenticated using((select public.health_os_mfa_ok())) with check((select public.health_os_mfa_ok()));
create policy owner_only on public.supplement_versions to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create trigger validate_supplement before insert on public.supplement_versions for each row execute function public.check_supplement();
alter table public.supplement_intakes enable row level security;
revoke all on public.supplement_intakes from public,anon,authenticated,service_role;
grant select,insert(supplement_id,version,local_date,revision,status) on public.supplement_intakes to authenticated;
create policy health_mfa on public.supplement_intakes as restrictive for all to authenticated using((select public.health_os_mfa_ok())) with check((select public.health_os_mfa_ok()));
create policy owner_only on public.supplement_intakes to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create trigger validate_supplement before insert on public.supplement_intakes for each row execute function public.check_supplement();
create function public.supplement_snapshot(p_start date default null,p_end date default null) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('versions',coalesce((select jsonb_agg(v order by revision) from public.supplement_versions v where user_id=auth.uid()),'[]'),
 'events',coalesce((select jsonb_agg(e) from (select distinct on(supplement_id,local_date) supplement_id,version,local_date,revision,status from public.supplement_intakes where user_id=auth.uid() and (p_start is null or local_date>=p_start) and (p_end is null or local_date<=p_end) order by supplement_id,local_date,revision desc)e),'[]'))
$$;
revoke all on function public.supplement_snapshot(date,date) from public,anon,service_role;
grant execute on function public.supplement_snapshot(date,date) to authenticated;

-- Optional navigation target on a specific version, not an extra completion counter.
alter table public.routine_versions add column module_path text check(module_path in ('/koerper','/ernaehrung','/krafttraining','/aktivitaet','/vitalwerte','/schlaf','/supplements'));
grant insert(module_path) on public.routine_versions to authenticated;
create function public.create_linked_routine(
  p_module_path text, p_effective_from date, p_title text, p_category text, p_recurrence_kind text,
  p_end_date date default null, p_description text default null, p_duration_minutes integer default null,
  p_day_period text default null, p_local_time time default null, p_priority smallint default 2,
  p_interval_count smallint default null, p_weekdays smallint[] default null,
  p_month_day smallint default null, p_weekly_target smallint default null
) returns uuid language plpgsql security invoker set search_path='' as $$
declare uid uuid := auth.uid(); routine uuid;
begin
  if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  insert into public.routine_definitions(user_id) values(uid) returning id into routine;
  insert into public.routine_versions(module_path,user_id,routine_id,effective_from,title,category,recurrence_kind,end_date,description,duration_minutes,day_period,local_time,priority,interval_count,weekdays,month_day,weekly_target)
    values(p_module_path,uid,routine,p_effective_from,p_title,p_category,p_recurrence_kind,p_end_date,p_description,p_duration_minutes,p_day_period,p_local_time,p_priority,p_interval_count,p_weekdays,p_month_day,p_weekly_target);
  return routine;
end $$;
revoke all on function public.create_linked_routine(text,date,text,text,text,date,text,integer,text,time,smallint,smallint,smallint[],smallint,smallint) from public, anon, service_role;
grant execute on function public.create_linked_routine(text,date,text,text,text,date,text,integer,text,time,smallint,smallint,smallint[],smallint,smallint) to authenticated;
notify pgrst,'reload schema';
