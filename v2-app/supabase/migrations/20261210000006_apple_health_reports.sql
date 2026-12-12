-- Read projections over the existing import store. No copy of health measurements.
create index hae_calendar on hae_private.readings(owner,local_date,metric);
create table public.apple_health_goals (
 user_id uuid primary key default auth.uid() references public.user_settings(user_id) on delete cascade,
 sleep_minutes integer check(sleep_minutes between 1 and 1440),
 daily_steps integer check(daily_steps between 1 and 200000),
 weekly_minutes integer check(weekly_minutes between 1 and 10080),
 revision integer not null default 1 check(revision>0)
);
alter table public.apple_health_goals enable row level security;
revoke all on public.apple_health_goals from public,anon,authenticated,service_role;
grant select on public.apple_health_goals to authenticated;
grant select,insert,update(sleep_minutes,daily_steps,weekly_minutes,revision) on public.apple_health_goals to health_os_hae;
create policy apple_goals_read on public.apple_health_goals for select to authenticated using(user_id=(select auth.uid()));
create policy apple_goals_write on public.apple_health_goals to health_os_hae using(user_id=public.health_os_v2_routine_caller_id()) with check(user_id=public.health_os_v2_routine_caller_id());
create function public.save_apple_goals(p_revision integer,p_sleep integer,p_steps integer,p_minutes integer) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=public.health_os_v2_routine_caller_id();
begin
 if p_revision=0 then
 insert into public.apple_health_goals(user_id,sleep_minutes,daily_steps,weekly_minutes) values(u,p_sleep,p_steps,p_minutes) on conflict do nothing;
 else
 update public.apple_health_goals set sleep_minutes=p_sleep,daily_steps=p_steps,weekly_minutes=p_minutes,revision=revision+1 where user_id=u and revision=p_revision;
 end if;
 if not found then raise sqlstate 'PT409' using message='GOAL_CONFLICT'; end if;
end$$;
create function public.apple_health_report(p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=public.health_os_v2_routine_caller_id(); report jsonb;
begin
 if u is null or p_from is null or p_to is null or p_to-p_from not between 0 and 366 then raise exception 'INVALID_PERIOD'; end if;
 perform set_config('hae.owner',u::text,true);
 with daily as (
 select local_date as day,metric,unit,source,kind,avg(value) as mean,sum(value) as total,
 (array_agg(value order by at desc))[1] as latest,max(at) as at
 from hae_private.readings where owner=u and local_date between p_from and p_to
 and (metric in ('heart_rate_avg','resting_heart_rate','heart_rate_variability','respiratory_rate','oxygen_saturation','step_count','active_energy','walking_running_distance','cycling_distance','swimming_distance','vo2_max','apple_exercise_time','apple_stand_hour') or starts_with(metric,'sleep_analysis_'))
 group by local_date,metric,unit,source,kind
 ), segments as (
 select at,ends,stage,zone,source,((ends at time zone zone)+interval '12 hours')::date as day from hae_private.readings
 where owner=u and metric='sleep_analysis' and local_date between p_from-2 and p_to
 ), workouts as (
 select at,ends,stage,zone,source,value,metric,local_date as day from hae_private.readings where owner=u and local_date between p_from and p_to and metric in ('workout_duration','workout_elapsed')
 )
 select jsonb_build_object('daily',coalesce((select jsonb_agg(to_jsonb(d) order by day) from daily d),'[]'::jsonb),
 'segments',coalesce((select jsonb_agg(to_jsonb(s) order by at) from segments s where day between p_from and p_to),'[]'::jsonb),
 'workouts',coalesce((select jsonb_agg(to_jsonb(w) order by at desc) from workouts w),'[]'::jsonb),
 'synced',(select max(finished) from hae_private.runs where owner=u),
 'bytes',(select sum(pg_total_relation_size(c.oid)) from pg_class c where relnamespace='hae_private'::regnamespace and relkind='r')) into report;
 return report;
end$$;
revoke all on function public.apple_health_report(date,date),public.save_apple_goals(integer,integer,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.apple_health_report(date,date),public.save_apple_goals(integer,integer,integer,integer) to authenticated;
grant health_os_hae to postgres;
grant create on schema public to health_os_hae;
alter function public.apple_health_report(date,date) owner to health_os_hae;
alter function public.save_apple_goals(integer,integer,integer,integer) owner to health_os_hae;
revoke create on schema public from health_os_hae;
revoke health_os_hae from postgres;
