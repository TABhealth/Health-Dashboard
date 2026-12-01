-- Existing exception rows remain revision zero; no historical information is invented.
create table public.routine_exception_revisions (
  id uuid primary key default gen_random_uuid(),
  exception_id uuid not null references public.routine_exceptions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  revision integer not null check (revision > 0),
  starts_on date not null, ends_on date not null,
  kind text not null check (kind in ('rest','illness','holiday','pause','custom')),
  active boolean not null,
  created_at timestamptz not null default now(),
  unique (exception_id, revision),
  check (isfinite(starts_on) and isfinite(ends_on) and ends_on >= starts_on)
);
alter table public.routine_exception_revisions enable row level security;
revoke all on public.routine_exception_revisions from public, anon, authenticated;
grant select on public.routine_exception_revisions to authenticated, health_os_routine_rpc;
grant insert on public.routine_exception_revisions to health_os_routine_rpc;
create policy owner_select on public.routine_exception_revisions for select to authenticated using (user_id = auth.uid());
create policy rpc_select on public.routine_exception_revisions for select to health_os_routine_rpc using (user_id = public.health_os_v2_routine_caller_id());
create policy rpc_insert on public.routine_exception_revisions for insert to health_os_routine_rpc with check (user_id = public.health_os_v2_routine_caller_id());

create view public.routine_current_exceptions with (security_invoker = true) as
  select e.id, e.user_id, e.routine_id,
    coalesce(r.starts_on,e.starts_on) as starts_on, coalesce(r.ends_on,e.ends_on) as ends_on,
    coalesce(r.kind,e.kind) as kind, coalesce(r.revision,0) as revision
  from public.routine_exceptions e
  left join lateral (select * from public.routine_exception_revisions x where x.exception_id=e.id order by x.revision desc limit 1) r on true
  where coalesce(r.active,true);
revoke all on public.routine_current_exceptions from public, anon, authenticated;
grant select on public.routine_current_exceptions to authenticated, health_os_routine_rpc;

-- Future edits/cancellations append an immutable event. A whole affected range
-- must be future and unmaterialized; otherwise a reviewed correction is needed.
create function public.health_os_v2_revise_routine_exception(
  p_exception_id uuid, p_expected_revision integer, p_starts_on date,
  p_ends_on date, p_kind text, p_active boolean
) returns public.routine_exception_revisions
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.health_os_v2_routine_caller_id();
  base public.routine_exceptions%rowtype;
  current_row public.routine_current_exceptions%rowtype;
  today date;
  result public.routine_exception_revisions%rowtype;
begin
  if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if p_exception_id is null or p_expected_revision is null or p_expected_revision < 0 or p_active is null
     or p_starts_on is null or p_ends_on is null or not pg_catalog.isfinite(p_starts_on) or not pg_catalog.isfinite(p_ends_on)
     or p_starts_on > p_ends_on or p_kind is null or p_kind not in ('rest','illness','holiday','pause','custom') then
    raise exception 'Invalid exception revision' using errcode='22023'; end if;
  select * into base from public.routine_exceptions where id=p_exception_id and user_id=uid;
  if not found then raise exception 'Exception not available' using errcode='42501'; end if;
  perform 1 from public.routine_definitions where id=base.routine_id and user_id=uid for update;
  select * into current_row from public.routine_current_exceptions where id=p_exception_id and user_id=uid;
  if not found then raise exception 'Exception is no longer active' using errcode='40001'; end if;
  if current_row.revision <> p_expected_revision then raise exception 'Exception revision conflict' using errcode='40001'; end if;
  select (pg_catalog.now() at time zone timezone)::date into today from public.profiles where id=uid;
  if current_row.starts_on <= today or p_starts_on <= today then
    raise exception 'Historical exceptions require a reviewed correction' using errcode='23514'; end if;
  if exists (select 1 from public.routine_instances i where i.user_id=uid and i.routine_id=base.routine_id
    and (i.local_date between current_row.starts_on and current_row.ends_on or i.local_date between p_starts_on and p_ends_on)) then
    raise exception 'Exception revision intersects a materialized instance' using errcode='23514'; end if;
  if p_active and exists (select 1 from public.routine_current_exceptions e where e.user_id=uid and e.routine_id=base.routine_id and e.id<>base.id
      and e.starts_on<=p_ends_on and p_starts_on<=e.ends_on) then
    raise exception 'Exception revision overlaps another exception' using errcode='23514'; end if;
  insert into public.routine_exception_revisions(exception_id,user_id,revision,starts_on,ends_on,kind,active)
    values(base.id,uid,p_expected_revision+1,p_starts_on,p_ends_on,p_kind,p_active) returning * into result;
  return result;
end $$;

-- Allow only the dedicated RLS-bound owner to read the profile for local dates.
grant select on public.profiles, public.user_settings to health_os_routine_rpc;
create policy routine_rpc_profile on public.profiles for select to health_os_routine_rpc using (id = public.health_os_v2_routine_caller_id());
create policy routine_rpc_settings on public.user_settings for select to health_os_routine_rpc using (user_id = public.health_os_v2_routine_caller_id());
grant create on schema public to health_os_routine_rpc;
do $$ begin execute format('grant health_os_routine_rpc to %I', current_user); end $$;
alter function public.health_os_v2_revise_routine_exception(uuid,integer,date,date,text,boolean) owner to health_os_routine_rpc;
set local role health_os_routine_rpc;
revoke all on function public.health_os_v2_revise_routine_exception(uuid,integer,date,date,text,boolean) from public, anon, authenticated, service_role;
grant execute on function public.health_os_v2_revise_routine_exception(uuid,integer,date,date,text,boolean) to authenticated;
reset role;

-- Existing RPC and guard now consult the active projection, not obsolete revisions.
do $$ declare definition text; begin
  select pg_catalog.pg_get_functiondef('public.health_os_v2_materialize_routine(uuid,uuid,date,text,smallint)'::regprocedure) into definition;
  definition := replace(definition, 'from public.routine_exceptions e where e.user_id = uid', 'from public.routine_current_exceptions e where e.user_id = uid');
  execute definition;
end $$;
do $$ begin execute format('revoke health_os_routine_rpc from %I', current_user); end $$;
revoke create on schema public from health_os_routine_rpc;

create or replace function public.health_os_v2_guard_new_routine_exception()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare local_today date;
begin
  perform 1 from public.routine_definitions where id=new.routine_id and user_id=new.user_id for update;
  if not found then raise exception 'Routine not available' using errcode='23503'; end if;
  select (pg_catalog.now() at time zone p.timezone)::date into local_today from public.profiles p where p.id=auth.uid();
  if local_today is null then raise exception 'Profile not available' using errcode='42501'; end if;
  if not pg_catalog.isfinite(new.starts_on) or not pg_catalog.isfinite(new.ends_on) or new.starts_on <= local_today then
    raise exception 'Historical exceptions require an explicit revision mechanism' using errcode='23514'; end if;
  if exists (select 1 from public.routine_instances i where i.user_id=new.user_id and i.routine_id=new.routine_id and i.local_date between new.starts_on and new.ends_on) then
    raise exception 'Exception intersects an existing instance' using errcode='23514'; end if;
  if exists (select 1 from public.routine_current_exceptions e where e.user_id=new.user_id and e.routine_id=new.routine_id and e.starts_on<=new.ends_on and new.starts_on<=e.ends_on) then
    raise exception 'Overlapping exceptions require a revision mechanism' using errcode='23514'; end if;
  return new;
end $$;

-- Freeze calendar settings once a routine exists. Locks serialize settings changes
-- with creation of the first routine, preventing races between the two actions.
create function public.health_os_v2_lock_routine_calendar() returns trigger
language plpgsql security invoker set search_path='' as $$
declare uid uuid; setting public.user_settings%rowtype;
begin
  if tg_table_name = 'routine_definitions' then
    select * into setting from public.user_settings where user_id=new.user_id for update;
    if not found or setting.week_starts_on not in (0,1) then raise exception 'Set week start to Sunday or Monday before creating routines' using errcode='23514'; end if;
    return new;
  end if;
  uid := case when tg_table_name='profiles' then old.id else old.user_id end;
  perform 1 from public.user_settings where user_id=uid for update;
  if tg_table_name='profiles' then
    if new.timezone is distinct from old.timezone and exists(select 1 from public.routine_definitions where user_id=uid) then
      raise exception 'Timezone change is unavailable while routines exist' using errcode='23514'; end if;
  else
    if new.week_starts_on is distinct from old.week_starts_on and exists(select 1 from public.routine_definitions where user_id=uid) then
      raise exception 'Week start change is unavailable while routines exist' using errcode='23514'; end if;
  end if;
  return new;
end $$;
revoke all on function public.health_os_v2_lock_routine_calendar() from public, anon, authenticated;
create trigger routine_calendar_on_create before insert on public.routine_definitions for each row execute function public.health_os_v2_lock_routine_calendar();
create trigger routine_calendar_on_profile before update of timezone on public.profiles for each row execute function public.health_os_v2_lock_routine_calendar();
create trigger routine_calendar_on_settings before update of week_starts_on on public.user_settings for each row execute function public.health_os_v2_lock_routine_calendar();
