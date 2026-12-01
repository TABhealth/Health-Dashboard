-- V2 routine foundation; no V1 tables or data are changed and no backfill is required.
create table public.routine_definitions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  is_active boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  check (archived_at is null or not is_active)
);

create table public.routine_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id uuid not null,
  effective_from date not null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  description text check (char_length(description) <= 2000),
  category text not null check (char_length(btrim(category)) between 1 and 80),
  duration_minutes integer check (duration_minutes between 1 and 1440),
  day_period text check (day_period in ('morning','afternoon','evening','anytime')),
  local_time time,
  priority smallint not null default 2 check (priority between 1 and 3),
  end_date date check (end_date is null or end_date >= effective_from),
  recurrence_kind text not null check (recurrence_kind in ('daily','weekdays','interval_days','interval_weeks','monthly','weekly_target')),
  interval_count smallint,
  weekdays smallint[],
  month_day smallint,
  weekly_target smallint,
  created_at timestamptz not null default now(),
  unique (id, routine_id, user_id),
  unique (routine_id, effective_from),
  foreign key (routine_id, user_id) references public.routine_definitions(id, user_id) on delete cascade,
  check (coalesce((
    (recurrence_kind = 'daily' and interval_count is null and weekdays is null and month_day is null and weekly_target is null) or
    (recurrence_kind = 'weekdays' and interval_count is null and weekdays is not null and cardinality(weekdays) between 1 and 7 and array_position(weekdays, null) is null and weekdays <@ array[0,1,2,3,4,5,6]::smallint[] and month_day is null and weekly_target is null) or
    (recurrence_kind in ('interval_days','interval_weeks') and interval_count between 1 and 365 and weekdays is null and month_day is null and weekly_target is null) or
    (recurrence_kind = 'monthly' and interval_count is null and weekdays is null and month_day between 1 and 31 and weekly_target is null) or
    (recurrence_kind = 'weekly_target' and interval_count is null and weekdays is null and month_day is null and weekly_target between 1 and 7)
  ), false))
);

create table public.routine_instances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id uuid not null,
  version_id uuid not null,
  local_date date not null,
  timezone text not null check (char_length(timezone) between 1 and 64 and public.health_os_v2_is_valid_timezone(timezone)),
  created_at timestamptz not null default now(),
  unique (id, user_id),
  unique (routine_id, local_date),
  foreign key (version_id, routine_id, user_id) references public.routine_versions(id, routine_id, user_id) on delete restrict
);

create table public.routine_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  description text check (char_length(description) <= 2000),
  local_date date not null,
  timezone text not null check (char_length(timezone) between 1 and 64 and public.health_os_v2_is_valid_timezone(timezone)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.routine_status_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  instance_id uuid,
  task_id uuid,
  status text not null check (status in ('planned','completed','skipped','moved','paused')),
  moved_to_date date,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  client_request_id uuid not null,
  unique (user_id, client_request_id),
  check (num_nonnulls(instance_id, task_id) = 1),
  check ((status = 'moved' and moved_to_date is not null) or (status <> 'moved' and moved_to_date is null)),
  foreign key (instance_id, user_id) references public.routine_instances(id, user_id) on delete restrict,
  foreign key (task_id, user_id) references public.routine_tasks(id, user_id) on delete restrict
);

create table public.routine_exceptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id uuid not null,
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  kind text not null check (kind in ('rest','illness','holiday','pause','custom')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (routine_id, user_id) references public.routine_definitions(id, user_id) on delete cascade
);

create index routine_versions_user_date_idx on public.routine_versions(user_id, routine_id, effective_from desc);
create index routine_instances_user_date_idx on public.routine_instances(user_id, local_date);
create index routine_tasks_user_date_idx on public.routine_tasks(user_id, local_date);
create index routine_status_events_instance_idx on public.routine_status_events(user_id, instance_id, occurred_at desc, id desc);
create index routine_status_events_task_idx on public.routine_status_events(user_id, task_id, occurred_at desc, id desc);
create index routine_exceptions_user_dates_idx on public.routine_exceptions(user_id, starts_on, ends_on);

create trigger routine_definitions_updated before update on public.routine_definitions for each row execute function public.health_os_v2_set_updated_at();
create trigger routine_tasks_updated before update on public.routine_tasks for each row execute function public.health_os_v2_set_updated_at();
create trigger routine_exceptions_updated before update on public.routine_exceptions for each row execute function public.health_os_v2_set_updated_at();

-- Historical versions, instances and status events are append-only for API users.
do $$
declare t text;
begin
  foreach t in array array['routine_definitions','routine_versions','routine_instances','routine_tasks','routine_status_events','routine_exceptions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert on public.%I to authenticated', t);
    execute format('create policy owner_select on public.%I for select to authenticated using (user_id = auth.uid())', t);
    execute format('create policy owner_insert on public.%I for insert to authenticated with check (user_id = auth.uid())', t);
  end loop;
  foreach t in array array['routine_definitions','routine_tasks','routine_exceptions'] loop
    execute format('grant update on public.%I to authenticated', t);
    execute format('create policy owner_update on public.%I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
