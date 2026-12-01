-- Definition and initial version are created together; all existing RLS,
-- constraints and version triggers apply under the caller's permissions.
create function public.health_os_v2_create_routine(
  p_effective_from date, p_title text, p_category text, p_recurrence_kind text,
  p_end_date date default null, p_description text default null, p_duration_minutes integer default null,
  p_day_period text default null, p_local_time time default null, p_priority smallint default 2,
  p_interval_count smallint default null, p_weekdays smallint[] default null,
  p_month_day smallint default null, p_weekly_target smallint default null
) returns uuid language plpgsql security invoker set search_path='' as $$
declare uid uuid := auth.uid(); routine uuid;
begin
  if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  insert into public.routine_definitions(user_id) values(uid) returning id into routine;
  insert into public.routine_versions(user_id,routine_id,effective_from,title,category,recurrence_kind,end_date,description,duration_minutes,day_period,local_time,priority,interval_count,weekdays,month_day,weekly_target)
    values(uid,routine,p_effective_from,p_title,p_category,p_recurrence_kind,p_end_date,p_description,p_duration_minutes,p_day_period,p_local_time,p_priority,p_interval_count,p_weekdays,p_month_day,p_weekly_target);
  return routine;
end $$;
revoke all on function public.health_os_v2_create_routine(date,text,text,text,date,text,integer,text,time,smallint,smallint,smallint[],smallint,smallint) from public, anon, service_role;
grant execute on function public.health_os_v2_create_routine(date,text,text,text,date,text,integer,text,time,smallint,smallint,smallint[],smallint,smallint) to authenticated;
