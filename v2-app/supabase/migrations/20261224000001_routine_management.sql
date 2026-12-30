-- Classification is independent of recurrence. No historical backfill.
create table public.routine_category_changes(
 user_id uuid not null, routine_id uuid not null, revision integer not null check(revision>0),
 effective_day date not null, through_version date not null,
 category text not null check(length(btrim(category)) between 1 and 80),
 created_at timestamptz not null default clock_timestamp(),
 primary key(user_id,routine_id,revision),
 foreign key(routine_id,user_id) references public.routine_definitions(id,user_id) on delete cascade
);
alter table public.routine_category_changes enable row level security;
revoke all on public.routine_category_changes from public,anon,authenticated,service_role;
grant select on public.routine_category_changes to authenticated;
create policy health_mfa on public.routine_category_changes as restrictive for all to authenticated
 using(public.health_os_mfa_ok()) with check(public.health_os_mfa_ok());
create policy owner_read on public.routine_category_changes for select to authenticated using(user_id=auth.uid());

create role hos_routine_manager nologin noinherit nobypassrls;
grant hos_routine_manager to postgres;
grant usage,create on schema public to hos_routine_manager;
grant execute on function public.health_os_v2_routine_caller_id() to hos_routine_manager;
grant select(id,timezone) on public.profiles to hos_routine_manager;
create policy manager_zone on public.profiles for select to hos_routine_manager using(id=public.health_os_v2_routine_caller_id());
grant select(id,user_id,routine_id,effective_from) on public.routine_versions to hos_routine_manager;
create policy manager_versions on public.routine_versions for select to hos_routine_manager using(user_id=public.health_os_v2_routine_caller_id());
grant select,insert on public.routine_category_changes to hos_routine_manager;
create policy manager_categories on public.routine_category_changes to hos_routine_manager
 using(user_id=public.health_os_v2_routine_caller_id()) with check(user_id=public.health_os_v2_routine_caller_id());
-- UPDATE on one column permits FOR UPDATE. The RPC never updates a definition.
grant select(id,user_id,updated_at,is_active),update(is_active),delete on public.routine_definitions to hos_routine_manager;
grant select(id,routine_id,user_id),delete on public.routine_instances to hos_routine_manager;
grant select(instance_id,user_id),delete on public.strength_routine_links,public.routine_status_events to hos_routine_manager;
create policy manager_definition on public.routine_definitions to hos_routine_manager using(user_id=public.health_os_v2_routine_caller_id()) with check(false);
create policy manager_instances on public.routine_instances to hos_routine_manager using(user_id=public.health_os_v2_routine_caller_id());
create policy manager_events on public.routine_status_events to hos_routine_manager using(user_id=public.health_os_v2_routine_caller_id() and instance_id is not null);
create policy manager_links on public.strength_routine_links to hos_routine_manager using(user_id=public.health_os_v2_routine_caller_id());

create function public.manage_routine(p_id uuid,p_updated timestamptz,p_latest uuid,p_revision integer,p_action text,p_category text default null)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=public.health_os_v2_routine_caller_id(); active boolean; latest record; rev integer; today date;
begin
 if u is null then raise insufficient_privilege;end if;
 select is_active into active from public.routine_definitions where user_id=u and id=p_id and updated_at=p_updated for update;
 if not found then raise exception 'STALE' using errcode='40001';end if;
 select id,effective_from into strict latest from public.routine_versions where user_id=u and routine_id=p_id order by effective_from desc limit 1;
 select coalesce(max(revision),0) into rev from public.routine_category_changes where user_id=u and routine_id=p_id;
 if latest.id is distinct from p_latest or rev is distinct from p_revision then raise exception 'STALE' using errcode='40001';end if;
 if p_action='category' and active then
  select (clock_timestamp() at time zone timezone)::date into strict today from public.profiles where id=u;
  insert into public.routine_category_changes(user_id,routine_id,revision,effective_day,through_version,category)
   values(u,p_id,rev+1,today,latest.effective_from,btrim(p_category));
 elsif p_action='delete' and p_category is null then
  delete from public.strength_routine_links l using public.routine_instances i where i.user_id=u and i.routine_id=p_id and l.user_id=u and l.instance_id=i.id;
  delete from public.routine_status_events e using public.routine_instances i where i.user_id=u and i.routine_id=p_id and e.user_id=u and e.instance_id=i.id;
  delete from public.routine_instances where user_id=u and routine_id=p_id;
  delete from public.routine_definitions where user_id=u and id=p_id;
  if not found then raise insufficient_privilege;end if;
 else raise invalid_parameter_value;end if;
end$$;
revoke all on function public.manage_routine from public,anon,authenticated,service_role;
grant execute on function public.manage_routine to authenticated;
alter function public.manage_routine owner to hos_routine_manager;
revoke create on schema public from hos_routine_manager;
revoke hos_routine_manager from postgres;

-- Retain all snapshot guards and read classifications in the same statement.
do $$ declare definition text; begin
 select pg_get_functiondef('public.health_os_v2_plan_snapshot(date,date)'::regprocedure) into definition;
 if strpos(definition,'''versions'',(select')=0 then raise exception 'Unexpected snapshot';end if;
 execute replace(definition,'''versions'',(select',
 $patch$'categories',(select coalesce(jsonb_agg(c),'[]') from (select * from public.routine_category_changes where user_id=auth.uid() and effective_day<=p_end limit 5001)c),
 'versions',(select$patch$);
end$$;
notify pgrst,'reload schema';
