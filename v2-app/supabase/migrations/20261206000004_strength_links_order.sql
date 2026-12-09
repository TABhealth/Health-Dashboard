create table public.strength_routine_links(
 session_id uuid primary key,
 instance_id uuid not null unique references public.routine_instances(id),
 user_id uuid not null default auth.uid(),
 foreign key(user_id,session_id) references public.strength_sessions(user_id,id) on delete cascade
);
alter table public.strength_routine_links enable row level security;
revoke all on public.strength_routine_links from public,anon,authenticated,service_role;
grant select,insert(session_id,instance_id) on public.strength_routine_links to authenticated;
create policy own_strength_links on public.strength_routine_links to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

create function public.strength_link_completion() returns trigger language plpgsql security invoker set search_path='' as $$
declare rev integer; last_status text;
begin
 if not exists(select 1 from public.strength_sessions s join public.routine_instances i on i.user_id=s.user_id and i.local_date=(s.started_at at time zone s.timezone)::date
 where s.id=new.session_id and s.user_id=auth.uid() and s.state='completed' and i.id=new.instance_id) then raise exception 'Kein passendes abgeschlossenes Training'; end if;
 select revision,status into rev,last_status from public.routine_status_events where instance_id=new.instance_id and user_id=auth.uid() order by revision desc limit 1;
 if last_status is not null and last_status <> 'planned' then raise exception 'Routine bereits bearbeitet'; end if;
 perform public.health_os_v2_change_routine_status(new.instance_id,null,'completed',null,coalesce(rev,0),gen_random_uuid());
 return new;
end $$;
revoke all on function public.strength_link_completion() from public,anon,authenticated,service_role;
create trigger strength_link_complete before insert on public.strength_routine_links for each row execute function public.strength_link_completion();

create function public.strength_reorder(p_session uuid,p_before uuid[],p_after uuid[]) returns void language plpgsql security invoker set search_path='' as $$
declare actual uuid[];
begin
 perform 1 from public.strength_sessions where id=p_session and user_id=auth.uid() for update;
 if not found then raise exception 'Training fehlt'; end if;
 perform 1 from public.strength_sets where session_id=p_session and user_id=auth.uid() order by id for update;
 select array_agg(id order by position,id) into actual from public.strength_sets where session_id=p_session and user_id=auth.uid();
 if actual is null or actual is distinct from p_before or cardinality(actual)<>cardinality(p_after) or not(actual <@ p_after and actual @> p_after) then raise exception 'Reihenfolge geändert' using errcode='40001'; end if;
 update public.strength_sets s set position=a.pos-1 from unnest(p_after) with ordinality as a(id,pos) where s.id=a.id and s.session_id=p_session and s.user_id=auth.uid();
end $$;
revoke all on function public.strength_reorder(uuid,uuid[],uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.strength_reorder(uuid,uuid[],uuid[]) to authenticated;
