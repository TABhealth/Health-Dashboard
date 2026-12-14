-- Snapshot the plan, never the source session FK or completion state.
do $migration$
begin
lock table public.strength_sessions, public.strength_sets in share row exclusive mode;
create table public.strength_templates (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users on delete cascade,
 source_id uuid not null,
 name text not null check(length(trim(name)) between 1 and 150),
 created_at timestamptz not null default now(),
 unique(user_id,source_id), unique(user_id,id)
);
create table public.strength_template_sets (
 user_id uuid not null, template_id uuid not null,
 ordinal bigint not null check(ordinal>0),
 exercise text not null, position integer not null check(position>=0),
 side text, kind text not null, kg numeric, reps integer, seconds integer,
 primary key(user_id,template_id,ordinal),
 foreign key(user_id,template_id) references public.strength_templates(user_id,id) on delete cascade
);
alter table public.strength_templates enable row level security;
alter table public.strength_template_sets enable row level security;
revoke all on public.strength_templates,public.strength_template_sets from public,anon,authenticated,service_role;
grant select on public.strength_templates,public.strength_template_sets to authenticated;
grant select,insert,delete on public.strength_templates to health_os_strength_edit;
grant insert on public.strength_template_sets to health_os_strength_edit;
grant select(user_id,session_id,id,exercise,position,side,kind,kg,reps,seconds) on public.strength_sets to health_os_strength_edit;
create policy template_read on public.strength_templates for select to authenticated
 using(user_id=(select auth.uid()) and (select public.health_os_mfa_ok()));
create policy template_sets_read on public.strength_template_sets for select to authenticated
 using(user_id=(select auth.uid()) and (select public.health_os_mfa_ok()));
create policy template_write on public.strength_templates to health_os_strength_edit
 using(user_id=(select public.health_os_v2_routine_caller_id())) with check(user_id=(select public.health_os_v2_routine_caller_id()));
create policy template_sets_write on public.strength_template_sets for insert to health_os_strength_edit
 with check(user_id=(select public.health_os_v2_routine_caller_id()));
create policy template_parent_read on public.strength_sessions for select to health_os_strength_edit
 using(user_id=(select public.health_os_v2_routine_caller_id()));
create policy template_source_read on public.strength_sets for select to health_os_strength_edit
 using(user_id=(select public.health_os_v2_routine_caller_id()));

insert into public.strength_templates(user_id,source_id,name,created_at)
 select user_id,id,template_name,started_at from public.strength_sessions where template_name is not null;
insert into public.strength_template_sets
 select t.user_id,t.id,row_number() over(partition by t.id order by s.position,s.id),
 s.exercise,s.position,s.side,s.kind,s.kg,s.reps,s.seconds
 from public.strength_templates t join public.strength_sets s on (s.user_id,s.session_id)=(t.user_id,t.source_id);

do $verify$
begin
 if exists(select from public.strength_sessions w where w.template_name is not null
 and not exists(select from public.strength_templates t where t.user_id=w.user_id and t.source_id=w.id and t.name=w.template_name))
 or (select count(*) from public.strength_sets s join public.strength_sessions w on w.id=s.session_id where w.template_name is not null)
 <> (select count(*) from public.strength_template_sets)
 then raise exception 'TEMPLATE_MIGRATION_INCOMPLETE'; end if;
end $verify$;
grant health_os_strength_edit to postgres;
grant create on schema public to health_os_strength_edit;
create function public.strength_snapshot_template() returns trigger language plpgsql security definer set search_path='' as $$
declare tid uuid;
begin
 if new.user_id is distinct from public.health_os_v2_routine_caller_id() then raise insufficient_privilege; end if;
 if old.template_name is not null then
  delete from public.strength_templates where user_id=new.user_id and source_id=new.id;
 end if;
 if new.template_name is not null then
  insert into public.strength_templates(user_id,source_id,name) values(new.user_id,new.id,new.template_name) returning id into tid;
  insert into public.strength_template_sets
   select new.user_id,tid,row_number() over(order by s.position,s.id),s.exercise,s.position,s.side,s.kind,s.kg,s.reps,s.seconds
   from public.strength_sets s where s.user_id=new.user_id and s.session_id=new.id;
 end if;
 return null;
end$$;
revoke all on function public.strength_snapshot_template() from public,anon,authenticated,service_role;
create trigger strength_snapshot after update of template_name on public.strength_sessions
 for each row when(old.template_name is distinct from new.template_name) execute function public.strength_snapshot_template();
alter function public.strength_snapshot_template() owner to health_os_strength_edit;

-- A detached template can still be removed deliberately, never by deleting a workout.
create function public.strength_remove_template(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=public.health_os_v2_routine_caller_id();
begin
 delete from public.strength_templates t where t.user_id=u and t.id=p_id
 and not exists(select from public.strength_sessions s where s.user_id=u and s.id=t.source_id);
 if not found then raise exception 'STALE_TEMPLATE' using errcode='40001'; end if;
end$$;
revoke all on function public.strength_remove_template(uuid) from public,anon,authenticated,service_role;
grant execute on function public.strength_remove_template(uuid) to authenticated;
alter function public.strength_remove_template(uuid) owner to health_os_strength_edit;
revoke create on schema public from health_os_strength_edit;
revoke health_os_strength_edit from postgres;

create or replace function public.strength_start_template(p_source uuid,p_zone text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare new_id uuid;
begin
 -- A single statement reads header and rows from the same MVCC snapshot.
 with plan as materialized (
  select id,name from public.strength_templates where user_id=auth.uid() and source_id=p_source
 ), workout as (
  insert into public.strength_sessions(title,timezone) select name,p_zone from plan returning id
 ), copied as (
  insert into public.strength_sets(session_id,exercise,position,side,kind,kg,reps,seconds)
  select w.id,s.exercise,s.position,s.side,s.kind,s.kg,s.reps,s.seconds
  from workout w cross join plan p join public.strength_template_sets s on s.template_id=p.id
  where s.user_id=auth.uid() order by s.ordinal
 )
 select id into strict new_id from workout;
 return new_id;
end$$;
revoke all on function public.strength_start_template(uuid,text) from public,anon,service_role;
grant execute on function public.strength_start_template(uuid,text) to authenticated;
notify pgrst,'reload schema';
end $migration$;
