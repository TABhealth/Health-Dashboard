-- Health OS 2027 V2: private profile and preference foundation.
-- This migration intentionally does not touch V1 tables (daily_logs, dashboard_states, food_vault).

create function public.health_os_v2_is_valid_timezone(candidate text)
returns boolean
language sql
stable
set search_path = pg_catalog
as $$
  select exists (
    select 1
    from pg_catalog.pg_timezone_names
    where name = candidate
  );
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  locale text not null default 'de'
    constraint health_os_v2_profiles_locale_format_check
      check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  timezone text not null default 'UTC'
    constraint health_os_v2_profiles_timezone_length_check
      check (char_length(timezone) between 1 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint health_os_v2_profiles_timezone_valid_check
    check (public.health_os_v2_is_valid_timezone(timezone))
);

create table public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  weight_unit text not null default 'kg'
    constraint health_os_v2_user_settings_weight_unit_check
      check (weight_unit in ('kg', 'lb')),
  distance_unit text not null default 'km'
    constraint health_os_v2_user_settings_distance_unit_check
      check (distance_unit in ('km', 'mi')),
  volume_unit text not null default 'ml'
    constraint health_os_v2_user_settings_volume_unit_check
      check (volume_unit in ('ml', 'fl_oz')),
  energy_unit text not null default 'kcal'
    constraint health_os_v2_user_settings_energy_unit_check
      check (energy_unit in ('kcal', 'kJ')),
  week_starts_on smallint not null default 1
    constraint health_os_v2_user_settings_week_starts_on_check
      check (week_starts_on between 0 and 6),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.health_os_v2_set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger health_os_v2_profiles_set_updated_at
before update on public.profiles
for each row execute function public.health_os_v2_set_updated_at();

create trigger health_os_v2_user_settings_set_updated_at
before update on public.user_settings
for each row execute function public.health_os_v2_set_updated_at();

create function public.health_os_v2_create_user_records()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger health_os_v2_after_auth_user_created
after insert on auth.users
for each row execute function public.health_os_v2_create_user_records();

-- Existing Auth accounts receive only the non-sensitive V2 defaults. No V1 health data is copied.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

insert into public.user_settings (user_id)
select id from auth.users
on conflict (user_id) do nothing;

alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;

revoke all on table public.profiles from anon;
revoke all on table public.user_settings from anon;
grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update on table public.user_settings to authenticated;

create policy health_os_v2_profiles_select_own
on public.profiles for select to authenticated
using (id = auth.uid());

create policy health_os_v2_profiles_insert_own
on public.profiles for insert to authenticated
with check (id = auth.uid());

create policy health_os_v2_profiles_update_own
on public.profiles for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy health_os_v2_user_settings_select_own
on public.user_settings for select to authenticated
using (user_id = auth.uid());

create policy health_os_v2_user_settings_insert_own
on public.user_settings for insert to authenticated
with check (user_id = auth.uid());

create policy health_os_v2_user_settings_update_own
on public.user_settings for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

revoke execute on function public.health_os_v2_set_updated_at() from public;
revoke execute on function public.health_os_v2_create_user_records() from public;
