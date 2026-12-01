-- Interim safety guard: there is no reliable exception revision model yet.
-- Preserve existing rows; do not invent historical changes or backfill.
revoke update, delete, insert on public.routine_exceptions from authenticated, anon, public;
grant insert (user_id, routine_id, starts_on, ends_on, kind, note)
  on public.routine_exceptions to authenticated;

create function public.health_os_v2_guard_new_routine_exception()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare local_today date;
begin
  -- The same parent lock as materialization serializes competing requests.
  perform 1 from public.routine_definitions
    where id = new.routine_id and user_id = new.user_id for update;
  if not found then raise exception 'Routine not available' using errcode = '23503'; end if;
  select (pg_catalog.now() at time zone p.timezone)::date into local_today
    from public.profiles p where p.id = auth.uid();
  if local_today is null then raise exception 'Profile not available' using errcode = '42501'; end if;
  if not pg_catalog.isfinite(new.starts_on) or not pg_catalog.isfinite(new.ends_on)
     or new.starts_on <= local_today then
    raise exception 'Historical exceptions require an explicit revision mechanism' using errcode = '23514';
  end if;
  if exists (select 1 from public.routine_instances i where i.user_id = new.user_id
             and i.routine_id = new.routine_id and i.local_date between new.starts_on and new.ends_on) then
    raise exception 'Exception intersects an existing instance' using errcode = '23514';
  end if;
  if exists (select 1 from public.routine_exceptions e where e.user_id = new.user_id
             and e.routine_id = new.routine_id and e.starts_on <= new.ends_on and new.starts_on <= e.ends_on) then
    raise exception 'Overlapping exceptions require a revision mechanism' using errcode = '23514';
  end if;
  return new;
end $$;

revoke all on function public.health_os_v2_guard_new_routine_exception() from public, anon, authenticated;
create trigger routine_exception_history_guard before insert on public.routine_exceptions
  for each row execute function public.health_os_v2_guard_new_routine_exception();
