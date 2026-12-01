-- Existing data must pass these checks before enabling stricter rules.
do $$ begin
  if exists (
    select 1 from public.routine_versions a join public.routine_versions b
      on a.routine_id=b.routine_id and a.effective_from < b.effective_from
      and a.end_date is not null and a.end_date >= b.effective_from
  ) then raise exception 'Overlapping routine versions require reviewed correction'; end if;
  if exists (
    select 1 from public.routine_instances i join public.routine_versions v on v.id=i.version_id
    where i.local_date < v.effective_from or (v.end_date is not null and i.local_date > v.end_date)
       or exists (select 1 from public.routine_versions later where later.routine_id=i.routine_id and later.effective_from>v.effective_from and later.effective_from<=i.local_date)
  ) then raise exception 'Existing instances have an invalid routine version'; end if;
end $$;

create function public.health_os_v2_validate_routine_version()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare latest public.routine_versions%rowtype;
begin
  perform 1 from public.routine_definitions where id=new.routine_id and user_id=new.user_id for update;
  if not found then raise exception 'Routine not available' using errcode='23503'; end if;
  select * into latest from public.routine_versions where routine_id=new.routine_id and user_id=new.user_id order by effective_from desc limit 1;
  if found and (new.effective_from <= latest.effective_from or (latest.end_date is not null and new.effective_from <= latest.end_date)) then
    raise exception 'Versions must be chronological and non-overlapping' using errcode='23514';
  end if;
  if exists (select 1 from public.routine_instances where routine_id=new.routine_id and user_id=new.user_id and local_date >= new.effective_from) then
    raise exception 'New version conflicts with materialized history' using errcode='23514';
  end if;
  return new;
end $$;

create function public.health_os_v2_validate_routine_instance()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare chosen public.routine_versions%rowtype;
begin
  perform 1 from public.routine_definitions where id=new.routine_id and user_id=new.user_id for update;
  if not found then raise exception 'Routine not available' using errcode='23503'; end if;
  select * into chosen from public.routine_versions where routine_id=new.routine_id and user_id=new.user_id and effective_from <= new.local_date order by effective_from desc limit 1;
  if not found or chosen.id <> new.version_id or (chosen.end_date is not null and new.local_date > chosen.end_date) then
    raise exception 'Instance does not match effective version' using errcode='23514';
  end if;
  return new;
end $$;

revoke all on function public.health_os_v2_validate_routine_version() from public, anon, authenticated;
revoke all on function public.health_os_v2_validate_routine_instance() from public, anon, authenticated;
create trigger routine_version_integrity before insert on public.routine_versions for each row execute function public.health_os_v2_validate_routine_version();
create trigger routine_instance_integrity before insert on public.routine_instances for each row execute function public.health_os_v2_validate_routine_instance();
