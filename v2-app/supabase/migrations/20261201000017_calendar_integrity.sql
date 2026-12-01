-- Existing closed weeks cannot be redefined by adding a backdated version.
create function public.health_os_v2_guard_routine_calendar_version() returns trigger
language plpgsql security invoker set search_path='' as $$
declare today date; previous public.routine_versions%rowtype; week_start smallint;
begin
  perform 1 from public.routine_definitions where id=new.routine_id and user_id=new.user_id for update;
  if not found then raise exception 'Routine not available' using errcode='23503'; end if;
  select * into previous from public.routine_versions where routine_id=new.routine_id and user_id=new.user_id order by effective_from desc limit 1;
  if found then
    select (pg_catalog.now() at time zone p.timezone)::date, s.week_starts_on into today, week_start
      from public.profiles p join public.user_settings s on s.user_id=p.id where p.id=new.user_id;
    if today is null or new.effective_from <= today then
      raise exception 'A routine revision cannot redefine a past or current day' using errcode='23514'; end if;
    if (previous.recurrence_kind='weekly_target' or new.recurrence_kind='weekly_target')
       and extract(dow from new.effective_from)::integer <> week_start then
      raise exception 'Weekly target revisions must start on a week boundary' using errcode='23514'; end if;
  end if;
  return new;
end $$;
revoke all on function public.health_os_v2_guard_routine_calendar_version() from public, anon, authenticated;
create trigger routine_version_calendar_guard before insert on public.routine_versions for each row execute function public.health_os_v2_guard_routine_calendar_version();

-- New instances use the profile's locked calendar settings. Existing instances
-- are returned before this check, preserving their original historical snapshots.
do $$ begin execute format('grant health_os_routine_rpc to %I', current_user); end $$;
do $$ declare definition text; needle text := '  if not d.is_active then'; begin
  select pg_catalog.pg_get_functiondef('public.health_os_v2_materialize_routine(uuid,uuid,date,text,smallint)'::regprocedure) into definition;
  if position(needle in definition)=0 then raise exception 'Materialization function has unexpected definition'; end if;
  definition := replace(definition, needle, E'  if not exists (select 1 from public.profiles p join public.user_settings s on s.user_id=p.id where p.id=uid and p.timezone=p_timezone and s.week_starts_on=p_week_starts_on) then\n    raise exception ''Calendar settings do not match profile'' using errcode = ''23514'';\n  end if;\n' || needle);
  execute definition;
end $$;
do $$ begin execute format('revoke health_os_routine_rpc from %I', current_user); end $$;
