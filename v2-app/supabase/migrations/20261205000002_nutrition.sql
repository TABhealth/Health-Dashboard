-- No backfill. Each document is one atomic meal, recipe or food snapshot.
create function public.health_os_v2_valid_food_items(items jsonb) returns boolean
language plpgsql immutable security invoker set search_path='' as $$
declare item jsonb; k text;
begin
 if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) not between 1 and 100 then return false; end if;
 for item in select value from jsonb_array_elements(items) loop
  if jsonb_typeof(item) <> 'object' or not item ?& array['name','quantity','unit','preparation','kcal','protein','carbs','fat','sugar','fibre']
    or item - array['name','quantity','unit','preparation','kcal','protein','carbs','fat','sugar','fibre'] <> '{}'::jsonb
    or jsonb_typeof(item->'name') <> 'string' or length(trim(item->>'name')) not between 1 and 120
    or coalesce(item->>'unit','') not in ('g','ml','portion')
    or coalesce(item->>'preparation','') not in ('raw','cooked','unspecified')
    or jsonb_typeof(item->'quantity') <> 'number' or (item->>'quantity')::numeric not between 0.01 and 100000
    or (item->>'unit'='portion' and (item->>'quantity')::numeric <> 1) then return false; end if;
  foreach k in array array['kcal','protein','carbs','fat','sugar','fibre'] loop
   if jsonb_typeof(item->k) not in ('number','null') or (item->>k)::numeric not between 0 and 100000 then return false; end if;
  end loop;
 end loop;
 return true;
end $$;
revoke all on function public.health_os_v2_valid_food_items(jsonb) from public,anon,service_role;
grant execute on function public.health_os_v2_valid_food_items(jsonb) to authenticated;

create table public.nutrition_records (
 id uuid primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade,
 kind text not null check(kind in ('meal','estimate','food','recipe','template')),
 title text not null check(length(trim(title)) between 1 and 120),
 category text not null check(category in ('breakfast','lunch','dinner','snack','drink')),
 local_date date not null, timezone text not null check(public.health_os_v2_is_valid_timezone(timezone)),
 items jsonb not null check(public.health_os_v2_valid_food_items(items)),
 favorite boolean not null default false, revision uuid not null default gen_random_uuid(),
 created_at timestamptz not null default now()
);
create index nutrition_owner_date on public.nutrition_records(user_id,local_date,kind);
alter table public.nutrition_records enable row level security;
revoke all on public.nutrition_records from public,authenticated,anon,service_role;
grant select,insert(id,kind,title,category,local_date,timezone,items,favorite),update(title,category,local_date,items,favorite,revision),delete on public.nutrition_records to authenticated;
create policy nutrition_owner on public.nutrition_records to authenticated
 using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

create table public.nutrition_goals (
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 kcal numeric check(kcal>0 and kcal<=100000), protein numeric check(protein>0 and protein<=10000),
 carbs numeric check(carbs>0 and carbs<=10000), fat numeric check(fat>0 and fat<=10000),
 sugar numeric check(sugar>0 and sugar<=10000), fibre numeric check(fibre>0 and fibre<=10000),
 ml numeric check(ml>0 and ml<=100000)
);
alter table public.nutrition_goals enable row level security;
revoke all on public.nutrition_goals from public,authenticated,anon,service_role;
grant select,insert(kcal,protein,carbs,fat,sugar,fibre,ml),update(kcal,protein,carbs,fat,sugar,fibre,ml) on public.nutrition_goals to authenticated;
create policy nutrition_goals_owner on public.nutrition_goals to authenticated
 using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
