-- Old marks represent one execution. Never rewrite historical events.
alter table public.activity_trackers add column multiple boolean not null default false;
alter table public.activity_marks add column executions integer not null default 1 check(executions>0);
grant update(multiple) on public.activity_trackers to hos_tracker_writer;
grant update(executions) on public.activity_marks to hos_tracker_writer;
create or replace function public.edit_tracker(p_owner uuid,p_id uuid,p_revision integer,p_action text,p_name text default null,p_day date default null)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=public.health_os_v2_routine_caller_id(); zone text; multi boolean;
begin
 if u is null or u is distinct from p_owner or public.health_os_mfa_ok() is not true then raise insufficient_privilege; end if;
 if p_action in ('create','create_many') and p_revision=0 then
 insert into public.activity_trackers(user_id,id,name,multiple) values(u,p_id,btrim(p_name),p_action='create_many');return;
 end if;
 update public.activity_trackers set revision=revision+1,
 multiple=case when p_action in ('single','many') then p_action='many' else multiple end, name=case when p_action in ('rename','single','many') then btrim(p_name) else name end,
 archived=case when p_action in ('archive','restore') then p_action='archive' else archived end
 where user_id=u and id=p_id and revision=p_revision and (not archived or p_action in ('restore','delete','rename','single','many')) returning multiple into multi;
 if not found then raise exception 'STALE' using errcode='40001'; end if;
 case
 when p_action='delete' then delete from public.activity_trackers where user_id=u and id=p_id;
 when p_action in ('mark','clear','increment','decrement') then
 select timezone into strict zone from public.profiles where id=u;
 if p_day is null or not isfinite(p_day) or p_day>(clock_timestamp() at time zone zone)::date then raise exception 'DAY';end if;
 if p_action='increment' and multi then
 insert into public.activity_marks(user_id,tracker_id,local_date) values(u,p_id,p_day)
 on conflict (user_id,tracker_id,local_date) do update set executions=activity_marks.executions+1;
 elsif p_action='decrement' then
 update public.activity_marks set executions=executions-1 where user_id=u and tracker_id=p_id and local_date=p_day and executions>1;
 if not found then delete from public.activity_marks where user_id=u and tracker_id=p_id and local_date=p_day;end if;
 elsif p_action='mark' then insert into public.activity_marks(user_id,tracker_id,local_date) values(u,p_id,p_day) on conflict do nothing;
 elsif p_action<>'clear' or exists(select from public.activity_marks where user_id=u and tracker_id=p_id and local_date=p_day and executions>1) then raise exception 'COUNT';
 else delete from public.activity_marks where user_id=u and tracker_id=p_id and local_date=p_day;end if;
 when p_action in ('rename','single','many','archive','restore') then return;
 else raise exception 'ACTION';
 end case;
end$$;

alter table public.routine_versions add column daily_target integer not null default 1 check(daily_target between 1 and 32767 and (daily_target=1 or recurrence_kind<>'weekly_target'));
grant insert(daily_target) on public.routine_versions to authenticated;
alter table public.routine_status_events add column executions integer check(executions between 0 and 32767), add column requested_status text;
create function public.create_counted_routine(
  p_daily_target integer,p_module_path text, p_effective_from date, p_title text, p_category text, p_recurrence_kind text,
  p_end_date date default null, p_description text default null, p_duration_minutes integer default null,
  p_day_period text default null, p_local_time time default null, p_priority smallint default 2,
  p_interval_count smallint default null, p_weekdays smallint[] default null,
  p_month_day smallint default null, p_weekly_target smallint default null
) returns uuid language plpgsql security invoker set search_path='' as $$
declare uid uuid := auth.uid(); routine uuid;
begin
  if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  insert into public.routine_definitions(user_id) values(uid) returning id into routine;
  insert into public.routine_versions(daily_target,module_path,user_id,routine_id,effective_from,title,category,recurrence_kind,end_date,description,duration_minutes,day_period,local_time,priority,interval_count,weekdays,month_day,weekly_target)
    values(p_daily_target,p_module_path,uid,routine,p_effective_from,p_title,p_category,p_recurrence_kind,p_end_date,p_description,p_duration_minutes,p_day_period,p_local_time,p_priority,p_interval_count,p_weekdays,p_month_day,p_weekly_target);
  return routine;
end $$;
revoke all on function public.create_counted_routine(integer,text,date,text,text,text,date,text,integer,text,time,smallint,smallint,smallint[],smallint,smallint) from public, anon, service_role;
grant execute on function public.create_counted_routine(integer,text,date,text,text,text,date,text,integer,text,time,smallint,smallint,smallint[],smallint,smallint) to authenticated;

grant health_os_routine_rpc to postgres;
grant select(instance_id,user_id) on public.strength_routine_links to health_os_routine_rpc;
create policy counted_link on public.strength_routine_links for select to health_os_routine_rpc using(user_id=public.health_os_v2_routine_caller_id());
create or replace function public.health_os_v2_change_routine_status(
  p_instance_id uuid, p_task_id uuid, p_status text, p_moved_to_date date,
  p_expected_revision integer, p_client_request_id uuid
) returns public.routine_status_events
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.health_os_v2_routine_caller_id();
  target uuid; goal integer; done integer; requested text:=p_status;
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
       or coalesce(prior_request.requested_status,prior_request.status) is distinct from p_status or prior_request.moved_to_date is distinct from p_moved_to_date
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
  select v.daily_target into goal from public.routine_instances i join public.routine_versions v on i.version_id=v.id and v.user_id=i.user_id where i.user_id=uid and i.id=p_instance_id;
  if goal>1 then
    done:=coalesce(previous.executions,0);
    if p_status in ('completed','planned') and (p_status='completed' or done>0) then
      done:=done+case when p_status='completed' then 1 else -1 end;
      if done>goal or (done=0 and exists(select from public.strength_routine_links where instance_id=p_instance_id and user_id=uid)) then raise exception 'COUNT' using errcode='22023';end if;
      p_status:=case when done=goal then 'completed' else 'planned' end;
    elsif done>0 then raise exception 'Undo individual executions first' using errcode='22023';
    elsif p_status=current_status and (p_status<>'moved' or p_moved_to_date is not distinct from previous.moved_to_date) then raise exception 'Unchanged' using errcode='22023';
    end if;
  elsif p_status = current_status and (p_status <> 'moved' or p_moved_to_date is not distinct from previous.moved_to_date) then
    raise exception 'Status is unchanged' using errcode = '22023';
  end if;
  insert into public.routine_status_events(executions,requested_status,user_id,instance_id,task_id,status,moved_to_date,client_request_id,revision,expected_revision)
    values (done,requested,uid,p_instance_id,p_task_id,p_status,p_moved_to_date,p_client_request_id,current_revision+1,current_revision) returning * into result;
  return result;
end $$;


revoke health_os_routine_rpc from postgres;
-- A linked session contributes exactly one credit. Undo that credit on unlink.
create function public.release_counted_credit() returns trigger language plpgsql security invoker set search_path='' as $$
declare e record;
begin
 if current_user='health_os_strength_edit' then
 select revision,executions into e from public.routine_status_events where user_id=old.user_id and instance_id=old.instance_id order by revision desc limit 1;
 if e.executions>0 then
 perform public.health_os_v2_change_routine_status(old.instance_id,null,'planned',null,e.revision,gen_random_uuid());
 end if;
 end if;
 return old;
end$$;
revoke all on function public.release_counted_credit() from public,anon,authenticated,service_role;
create trigger release_counted_credit after delete on public.strength_routine_links for each row execute function public.release_counted_credit();
notify pgrst,'reload schema';
