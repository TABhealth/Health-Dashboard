create or replace function public.health_os_v2_lock_routine_calendar() returns trigger
language plpgsql security invoker set search_path='' as $$
declare uid uuid; setting public.user_settings%rowtype;
begin
  if tg_table_name = 'routine_definitions' then
    if auth.uid() is not null and new.user_id <> auth.uid() then raise exception 'Routine not available' using errcode='42501'; end if;
    select * into setting from public.user_settings where user_id=new.user_id for update;
    if not found or setting.week_starts_on not in (0,1) then raise exception 'Set week start to Sunday or Monday before creating routines' using errcode='23514'; end if;
    return new;
  elsif tg_table_name='profiles' then
    uid := old.id;
    perform 1 from public.user_settings where user_id=uid for update;
    if new.timezone is distinct from old.timezone and exists(select 1 from public.routine_definitions where user_id=uid) then
      raise exception 'Timezone change is unavailable while routines exist' using errcode='23514'; end if;
  else
    uid := old.user_id;
    if new.week_starts_on is distinct from old.week_starts_on and exists(select 1 from public.routine_definitions where user_id=uid) then
      raise exception 'Week start change is unavailable while routines exist' using errcode='23514'; end if;
  end if;
  return new;
end $$;
