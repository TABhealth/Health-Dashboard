-- Archival is a one-way, current-time event until a versioned restoration exists.
create function public.health_os_v2_guard_routine_archival() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if old.archived_at is not null and (new.archived_at is distinct from old.archived_at or new.is_active is distinct from old.is_active) then
    raise exception 'Historical archival cannot be changed' using errcode='23514';
  end if;
  if old.is_active and not new.is_active then
    if new.archived_at is null or new.archived_at < pg_catalog.now() - interval '5 seconds' or new.archived_at > pg_catalog.now() + interval '5 seconds' then
      raise exception 'Archival must use the current time' using errcode='23514';
    end if;
    new.archived_at := pg_catalog.now();
  end if;
  return new;
end $$;
revoke all on function public.health_os_v2_guard_routine_archival() from public, anon, authenticated;
create trigger routine_archival_history_guard before update on public.routine_definitions
  for each row execute function public.health_os_v2_guard_routine_archival();
