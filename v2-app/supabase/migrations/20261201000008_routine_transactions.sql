-- Existing events have no reliable sequence or expected revision; never invent history.
do $$ begin
  if exists (select 1 from public.routine_status_events) then
    raise exception 'Existing routine status events need a reviewed migration before enabling revisions';
  end if;
end $$;

alter table public.routine_status_events
  add column revision integer not null check (revision > 0),
  add column expected_revision integer not null check (expected_revision >= 0),
  add constraint routine_event_revision_check check (revision = expected_revision + 1);
create unique index routine_event_instance_revision on public.routine_status_events(instance_id, revision) where instance_id is not null;
create unique index routine_event_task_revision on public.routine_status_events(task_id, revision) where task_id is not null;

-- Direct writes would bypass serialization and validation; all writes use the RPCs below.
revoke insert, update, delete on public.routine_instances, public.routine_status_events from authenticated, anon, public;
-- Preserve the original task date and owner even when it is later moved or corrected.
revoke update on public.routine_tasks from authenticated;
grant update (title, description) on public.routine_tasks to authenticated;

-- SECURITY DEFINER is necessary because direct INSERT must remain unavailable to callers.
-- The owner is the migration role; the empty search path and explicit auth.uid() ownership
-- checks are mandatory since this role bypasses RLS. No client-supplied user id is accepted.
create function public.health_os_v2_materialize_routine(
  p_routine_id uuid, p_version_id uuid, p_local_date date, p_timezone text, p_week_starts_on smallint
) returns public.routine_instances
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  v public.routine_versions%rowtype;
  d public.routine_definitions%rowtype;
  existing public.routine_instances%rowtype;
  result public.routine_instances%rowtype;
  days integer;
  month_end integer;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_routine_id is null or p_version_id is null or p_local_date is null or p_timezone is null or p_week_starts_on is null
     or p_week_starts_on not between 0 and 6 or not public.health_os_v2_is_valid_timezone(p_timezone) then
    raise exception 'Invalid materialization parameters' using errcode = '22023';
  end if;
  select * into d from public.routine_definitions where id = p_routine_id and user_id = uid for update;
  if not found then raise exception 'Routine not available' using errcode = '42501'; end if;
  select * into existing from public.routine_instances where routine_id = p_routine_id and local_date = p_local_date and user_id = uid;
  if found then
    if existing.version_id <> p_version_id or existing.timezone <> p_timezone or existing.week_starts_on <> p_week_starts_on then
      raise exception 'Existing instance differs from request' using errcode = '23505';
    end if;
    return existing;
  end if;
  if not d.is_active then raise exception 'Routine is not active' using errcode = '22023'; end if;
  select * into v from public.routine_versions where routine_id = p_routine_id and user_id = uid and effective_from <= p_local_date order by effective_from desc limit 1;
  if not found or v.id <> p_version_id or (v.end_date is not null and p_local_date > v.end_date) then
    raise exception 'Instance does not match effective version' using errcode = '23514';
  end if;
  days := p_local_date - v.effective_from;
  month_end := extract(day from (date_trunc('month', p_local_date::timestamp) + interval '1 month - 1 day'))::integer;
  if v.recurrence_kind = 'weekly_target'
    or (v.recurrence_kind = 'weekdays' and not (extract(dow from p_local_date)::smallint = any(v.weekdays)))
    or (v.recurrence_kind = 'interval_days' and days % v.interval_count <> 0)
    or (v.recurrence_kind = 'interval_weeks' and days % (v.interval_count * 7) <> 0)
    or (v.recurrence_kind = 'monthly' and extract(day from p_local_date)::integer <> least(v.month_day::integer, month_end)) then
    raise exception 'Date is not a scheduled occurrence' using errcode = '23514';
  end if;
  if exists (select 1 from public.routine_exceptions e where e.user_id = uid and e.routine_id = p_routine_id and p_local_date between e.starts_on and e.ends_on) then
    raise exception 'Occurrence is excluded by an exception' using errcode = '23514';
  end if;
  insert into public.routine_instances(user_id,routine_id,version_id,local_date,timezone,week_starts_on)
    values (uid,p_routine_id,p_version_id,p_local_date,p_timezone,p_week_starts_on) returning * into result;
  return result;
end $$;

create function public.health_os_v2_change_routine_status(
  p_instance_id uuid, p_task_id uuid, p_status text, p_moved_to_date date,
  p_expected_revision integer, p_client_request_id uuid
) returns public.routine_status_events
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  target uuid;
  original_date date;
  previous public.routine_status_events%rowtype;
  prior_request public.routine_status_events%rowtype;
  result public.routine_status_events%rowtype;
  current_revision integer := 0;
  current_status text := 'planned';
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if num_nonnulls(p_instance_id,p_task_id) <> 1 or p_client_request_id is null or p_expected_revision is null or p_expected_revision < 0
     or p_status is null or p_status not in ('planned','completed','skipped','moved','paused')
     or (p_status = 'moved') <> (p_moved_to_date is not null) then
    raise exception 'Invalid status parameters' using errcode = '22023';
  end if;
  target := coalesce(p_instance_id,p_task_id);
  if p_instance_id is not null then
    select local_date into original_date from public.routine_instances where id = p_instance_id and user_id = uid;
  else
    select local_date into original_date from public.routine_tasks where id = p_task_id and user_id = uid;
  end if;
  if not found then raise exception 'Activity not available' using errcode = '42501'; end if;
  if p_status = 'moved' and p_moved_to_date = original_date then
    raise exception 'Move must change the original date' using errcode = '22023';
  end if;
  -- All invocations acquire request lock first, then target lock, avoiding lost updates.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('request:' || uid::text || ':' || p_client_request_id::text, 0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('target:' || uid::text || ':' || target::text, 0));
  select * into prior_request from public.routine_status_events where user_id = uid and client_request_id = p_client_request_id;
  if found then
    if prior_request.instance_id is distinct from p_instance_id or prior_request.task_id is distinct from p_task_id
       or prior_request.status is distinct from p_status or prior_request.moved_to_date is distinct from p_moved_to_date
       or prior_request.expected_revision <> p_expected_revision then
      raise exception 'Request identifier already used for another action' using errcode = '23505';
    end if;
    return prior_request;
  end if;
  select * into previous from public.routine_status_events
    where user_id = uid and ((p_instance_id is not null and instance_id = p_instance_id) or (p_task_id is not null and task_id = p_task_id))
    order by revision desc limit 1;
  if found then current_revision := previous.revision; current_status := previous.status; end if;
  if current_revision <> p_expected_revision then
    raise exception 'Status revision conflict' using errcode = '40001';
  end if;
  if p_status = current_status and (p_status <> 'moved' or p_moved_to_date is not distinct from previous.moved_to_date) then
    raise exception 'Status is unchanged' using errcode = '22023';
  end if;
  insert into public.routine_status_events(user_id,instance_id,task_id,status,moved_to_date,client_request_id,revision,expected_revision)
    values (uid,p_instance_id,p_task_id,p_status,p_moved_to_date,p_client_request_id,current_revision+1,current_revision) returning * into result;
  return result;
end $$;

revoke all on function public.health_os_v2_materialize_routine(uuid,uuid,date,text,smallint) from public, anon, authenticated;
revoke all on function public.health_os_v2_change_routine_status(uuid,uuid,text,date,integer,uuid) from public, anon, authenticated;
grant execute on function public.health_os_v2_materialize_routine(uuid,uuid,date,text,smallint) to authenticated;
grant execute on function public.health_os_v2_change_routine_status(uuid,uuid,text,date,integer,uuid) to authenticated;
