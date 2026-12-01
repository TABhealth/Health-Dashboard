-- No backfill: this function operates on existing profile and settings rows only.
create function public.health_os_v2_save_settings(
  p_locale text, p_timezone text, p_weight_unit text, p_distance_unit text,
  p_volume_unit text, p_energy_unit text, p_week_starts_on smallint
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  update public.profiles set locale = p_locale, timezone = p_timezone
  where id = current_user_id;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;

  update public.user_settings
  set weight_unit = p_weight_unit, distance_unit = p_distance_unit,
      volume_unit = p_volume_unit, energy_unit = p_energy_unit,
      week_starts_on = p_week_starts_on
  where user_id = current_user_id;
  if not found then
    raise exception 'settings not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.health_os_v2_save_settings(text, text, text, text, text, text, smallint) from public, anon;
grant execute on function public.health_os_v2_save_settings(text, text, text, text, text, text, smallint) to authenticated;
