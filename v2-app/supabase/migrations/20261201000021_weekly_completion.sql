create function public.health_os_v2_record_weekly_completion(p_routine_id uuid,p_date date,p_request_id uuid) returns public.routine_status_events
language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.health_os_v2_routine_caller_id(); v public.routine_versions%rowtype; i public.routine_instances%rowtype; zone text; week_start smallint;
begin
 if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
 perform 1 from public.routine_definitions where id=p_routine_id and user_id=uid and is_active for update;
 if not found then raise exception 'Routine not available' using errcode='42501'; end if;
 if p_date is null or not isfinite(p_date) then raise exception 'Invalid date' using errcode='22023'; end if;
 select * into v from public.routine_versions where routine_id=p_routine_id and user_id=uid and effective_from<=p_date order by effective_from desc limit 1;
 if not found or v.recurrence_kind<>'weekly_target' or (v.end_date is not null and p_date>v.end_date) then raise exception 'Not a weekly target' using errcode='23514'; end if;
 select p.timezone,s.week_starts_on into zone,week_start from public.profiles p join public.user_settings s on s.user_id=p.id where p.id=uid;
 if p_date>(now() at time zone zone)::date then raise exception 'Future completion is not allowed' using errcode='23514'; end if;
 if exists(select 1 from public.routine_current_exceptions where user_id=uid and routine_id=p_routine_id and p_date between starts_on and ends_on) then raise exception 'Completion falls in pause' using errcode='23514'; end if;
 select * into i from public.routine_instances where user_id=uid and routine_id=p_routine_id and local_date=p_date;
 if not found then insert into public.routine_instances(user_id,routine_id,version_id,local_date,timezone,week_starts_on) values(uid,p_routine_id,v.id,p_date,zone,week_start) returning * into i; end if;
 return public.health_os_v2_change_routine_status(i.id,null,'completed',null,0,p_request_id);
end $$;
grant create on schema public to health_os_routine_rpc;
do $$ begin execute format('grant health_os_routine_rpc to %I',current_user); end $$;
alter function public.health_os_v2_record_weekly_completion(uuid,date,uuid) owner to health_os_routine_rpc;
set local role health_os_routine_rpc;
revoke all on function public.health_os_v2_record_weekly_completion(uuid,date,uuid) from public,anon,authenticated,service_role;
grant execute on function public.health_os_v2_record_weekly_completion(uuid,date,uuid) to authenticated;
reset role;
do $$ begin execute format('revoke health_os_routine_rpc from %I',current_user); end $$;
revoke create on schema public from health_os_routine_rpc;
