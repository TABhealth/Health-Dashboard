-- Completed training corrections only. No backfill or changes to existing measurements.
alter table public.strength_sessions add column calories_kcal numeric
 check (calories_kcal between 0 and 999999 and calories_kcal=round(calories_kcal,2));
alter table public.strength_routine_links add column completion_revision integer check(completion_revision>0);

create role health_os_strength_edit nologin noinherit nobypassrls;
grant health_os_strength_edit to postgres;
grant usage,create on schema public to health_os_strength_edit;
grant execute on function public.health_os_v2_routine_caller_id(),public.health_os_v2_is_valid_timezone(text) to health_os_strength_edit;
do $$
declare needs_grant boolean:=not pg_has_role('postgres','health_os_routine_rpc','usage');
begin
 if needs_grant then grant health_os_routine_rpc to postgres; end if;
 grant execute on function public.health_os_v2_change_routine_status(uuid,uuid,text,date,integer,uuid) to health_os_strength_edit;
 if needs_grant then revoke health_os_routine_rpc from postgres; end if;
end$$;
grant select,delete,update(started_at,elapsed_seconds,calories_kcal,revision) on public.strength_sessions to health_os_strength_edit;
grant select,delete on public.strength_routine_links to health_os_strength_edit;
grant select on public.routine_status_events to health_os_strength_edit;
create policy strength_history_owner on public.strength_sessions to health_os_strength_edit
 using(user_id=(select public.health_os_v2_routine_caller_id()) and state='completed')
 with check(user_id=(select public.health_os_v2_routine_caller_id()) and state='completed');
create policy strength_history_link on public.strength_routine_links to health_os_strength_edit
 using(user_id=(select public.health_os_v2_routine_caller_id()));
create policy strength_history_event on public.routine_status_events for select to health_os_strength_edit
 using(user_id=(select public.health_os_v2_routine_caller_id()));

-- Do not allow direct PostgREST updates to reopen a completed session, bypass
-- the correction RPC or reset its revision. Keep active session writes intact.
create function public.strength_guard_history() returns trigger language plpgsql set search_path='' as $$
begin
 if old.state='completed' and (new.state<>'completed' or
    (current_user<>'health_os_strength_edit' and new.elapsed_seconds<>old.elapsed_seconds))
 then raise exception 'Completed training requires correction' using errcode='42501'; end if;
 new.revision:=old.revision+1;
 return new;
end$$;
create trigger strength_history_guard before update on public.strength_sessions
 for each row execute function public.strength_guard_history();

-- Also invalidate an open delete/edit dialog on concurrent set changes.
create function public.strength_touch_history() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' and pg_trigger_depth()>1 then return null; end if;
 update public.strength_sessions set revision=revision+1 where state='completed'
  and id=coalesce(new.session_id,old.session_id) and user_id=coalesce(new.user_id,old.user_id);
 return null;
end$$;
create trigger strength_history_touch after insert or update or delete on public.strength_sets
 for each row execute function public.strength_touch_history();
revoke all on function public.strength_guard_history(),public.strength_touch_history() from public,anon,authenticated,service_role;

create or replace function public.strength_link_completion() returns trigger language plpgsql security invoker set search_path='' as $$
declare rev integer; last_status text;
begin
 update public.strength_sessions s set revision=s.revision+1
 where s.id=new.session_id and s.user_id=auth.uid() and s.state='completed'
 and exists(select from public.routine_instances i where i.id=new.instance_id and i.user_id=s.user_id
   and i.local_date=(s.started_at at time zone s.timezone)::date);
 if not found then raise exception 'Kein passendes abgeschlossenes Training'; end if;
 select revision,status into rev,last_status from public.routine_status_events
 where instance_id=new.instance_id and user_id=auth.uid() order by revision desc limit 1;
 if last_status is not null and last_status <> 'planned' then raise exception 'Routine bereits bearbeitet'; end if;
 new.completion_revision:=coalesce(rev,0)+1;
 perform public.health_os_v2_change_routine_status(new.instance_id,null,'completed',null,coalesce(rev,0),gen_random_uuid());
 return new;
end$$;

create function public.strength_correct_completed(p_session uuid,p_revision integer,p_day date,p_seconds integer,p_delete boolean,p_kcal numeric default null)
returns void language plpgsql security definer set search_path='' as $$
declare
 u uuid:=public.health_os_v2_routine_caller_id();
 s public.strength_sessions; l record; e record; local_start timestamp; revised_start timestamptz;
begin
 if u is null then raise insufficient_privilege; end if;
 select * into s from public.strength_sessions where user_id=u and id=p_session and state='completed' for update;
 if not found or s.revision is distinct from p_revision then raise exception 'STALE_SESSION' using errcode='40001'; end if;
 local_start:=s.started_at at time zone s.timezone;
 if p_delete is null or p_day is null or not isfinite(p_day) or p_seconds is null or p_seconds<0
    or (p_delete and (p_day,p_seconds,p_kcal) is distinct from (local_start::date,s.elapsed_seconds,s.calories_kcal))
    or (not p_delete and p_day>(now() at time zone s.timezone)::date)
 then raise exception 'INVALID_SESSION' using errcode='22023'; end if;
 revised_start:=s.started_at;
 if not p_delete and p_day<>local_start::date then
   revised_start:=(p_day+local_start::time) at time zone s.timezone;
   if (revised_start at time zone s.timezone) is distinct from (p_day+local_start::time)
   then raise exception 'INVALID_LOCAL_TIME' using errcode='22023'; end if;
 end if;
 if p_delete or p_day<>local_start::date then
   select instance_id,completion_revision,xmin as tx into l from public.strength_routine_links
    where session_id=s.id and user_id=u;
   if found then
     select status,revision,xmin as tx into e from public.routine_status_events
       where instance_id=l.instance_id and user_id=u order by revision desc limit 1;
     -- Legacy links and their implicit completion were inserted together.
     -- Never undo an independent later status event.
     if found and e.status='completed' and (e.revision=l.completion_revision or
        (l.completion_revision is null and l.tx=e.tx)) then
       perform public.health_os_v2_change_routine_status(l.instance_id,null,'planned',null,e.revision,gen_random_uuid());
     end if;
     delete from public.strength_routine_links where session_id=s.id and user_id=u;
   end if;
 end if;
 if p_delete then
   delete from public.strength_sessions where id=s.id and user_id=u;
 else
   update public.strength_sessions set started_at=revised_start,elapsed_seconds=p_seconds,calories_kcal=p_kcal
    where id=s.id and user_id=u;
 end if;
 if not found then raise exception 'STALE_SESSION' using errcode='40001'; end if;
end$$;
revoke all on function public.strength_correct_completed(uuid,integer,date,integer,boolean,numeric) from public,anon,authenticated,service_role;
grant execute on function public.strength_correct_completed(uuid,integer,date,integer,boolean,numeric) to authenticated;
alter function public.strength_correct_completed(uuid,integer,date,integer,boolean,numeric) owner to health_os_strength_edit;
revoke create on schema public from health_os_strength_edit;
revoke health_os_strength_edit from postgres;
notify pgrst,'reload schema';
