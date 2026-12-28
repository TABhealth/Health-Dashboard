-- Forward only, no historical values inferred or rewritten.
create table public.dashboard_layouts(
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 revision integer not null check(revision>0),
 sections text[] not null, metrics text[] not null, hidden text[] not null,
 updated_at timestamptz not null default now()
);
create table public.measurement_adjustments(
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 domain text not null check(domain in ('apple','body')),
 local_date date not null check(isfinite(local_date)),
 item text not null check(octet_length(item) between 2 and 1500),
 revision integer not null check(revision>0),
 original text not null check(length(original) between 1 and 200),
 replacement text check(length(replacement) between 1 and 30 and
 (case when replacement ~ '^[0-9]{1,9}([.][0-9]{1,8})?$' then replacement::numeric between 0 and 999999999
 else replacement in ('Core','REM','Deep','Awake','Asleep','Unspecified','In Bed') end)),
 created_at timestamptz not null default now(),
 primary key(user_id,domain,local_date,item,revision)
);
create table public.goal_changes(
 user_id uuid not null references auth.users on delete cascade,
 changed_at timestamptz not null default clock_timestamp(),
 area text not null check(area in ('nutrition_goals','strength_goals','apple_health_goals')),
 previous jsonb, current_values jsonb not null,
 primary key(user_id,area,changed_at)
);
do $$
declare t text;
begin
 foreach t in array array['dashboard_layouts','measurement_adjustments','goal_changes'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy owner_only on public.%I to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
  execute format('create policy health_mfa on public.%I as restrictive for all to authenticated using((select public.health_os_mfa_ok())) with check((select public.health_os_mfa_ok()))',t);
 end loop;
end$$;
grant insert(revision,sections,metrics,hidden),update(revision,sections,metrics,hidden) on public.dashboard_layouts to authenticated;
grant insert(domain,local_date,item,revision,original,replacement) on public.measurement_adjustments to authenticated;
grant insert(user_id,area,previous,current_values) on public.goal_changes to authenticated,health_os_hae;
create policy apple_goal_history on public.goal_changes for insert to health_os_hae with check(user_id=public.health_os_v2_routine_caller_id() and area='apple_health_goals');

create function public.validate_preferences() returns trigger language plpgsql set search_path='' as $$
declare sections text[]:=array['metrics','routines','body','activity','nutrition','strength','sync'];
 metrics text[]:=array['weight','sleep','resting-heart-rate','hrv','steps','energy','distance','vo2'];
 last_rev int;
begin
 if tg_table_name='goal_changes' then
  if pg_trigger_depth()<>2 then raise insufficient_privilege;end if;
  return new;
 end if;
 if new.user_id is distinct from auth.uid() or not public.health_os_mfa_ok() then raise insufficient_privilege;end if;
 if tg_table_name='dashboard_layouts' then
  if new.revision<>coalesce(old.revision,0)+1 then raise exception 'STALE' using errcode='40001';end if;
  if not (new.sections @> sections and cardinality(new.sections)=cardinality(sections) and array_ndims(new.sections)=1
   and new.metrics @> metrics and cardinality(new.metrics)=cardinality(metrics) and array_ndims(new.metrics)=1
   and new.hidden <@ (sections||metrics) and coalesce(array_ndims(new.hidden),1)=1 and cardinality(new.hidden)<=15
   and exists(select from unnest(sections) s where not (s=any(new.hidden)) and (s<>'metrics' or not new.hidden @> metrics)))
  then raise exception 'LAYOUT' using errcode='23514';end if;
  new.updated_at:=clock_timestamp();
 else
  perform pg_advisory_xact_lock(hashtextextended('adjustment'||new.user_id::text,0));
  select max(revision) into last_rev from public.measurement_adjustments where user_id=new.user_id and domain=new.domain and local_date=new.local_date and item=new.item;
  if new.revision<>coalesce(last_rev,0)+1 then raise exception 'STALE' using errcode='40001';end if;
 end if;
 return new;
end$$;
revoke all on function public.validate_preferences() from public,anon,authenticated,service_role;
create trigger validate_layout before insert or update on public.dashboard_layouts for each row execute function public.validate_preferences();
create trigger validate_adjustment before insert on public.measurement_adjustments for each row execute function public.validate_preferences();
create trigger protect_goal_changes before insert on public.goal_changes for each row execute function public.validate_preferences();

create function public.log_goal_change() returns trigger language plpgsql set search_path='' as $$
declare fields text[]:=array['user_id','revision','updated_at','created_at','move_kcal','exercise_minutes','stand_hours'];
 prior jsonb:=to_jsonb(old)-fields;
 current_goals jsonb:=to_jsonb(new)-fields;
begin
 if prior is distinct from current_goals then
  insert into public.goal_changes(user_id,area,previous,current_values) values(new.user_id,tg_table_name,prior,current_goals);
 end if;
 return null;
end$$;
revoke all on function public.log_goal_change() from public,anon,authenticated,service_role;
create trigger log_goal_change after insert or update on public.nutrition_goals for each row execute function public.log_goal_change();
create trigger log_goal_change after insert or update on public.strength_goals for each row execute function public.log_goal_change();
create trigger log_goal_change after insert or update on public.apple_health_goals for each row execute function public.log_goal_change();
