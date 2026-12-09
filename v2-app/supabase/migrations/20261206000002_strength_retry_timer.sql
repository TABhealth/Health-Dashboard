-- Retry identity belongs to a single owner and session.
alter table public.strength_sets add column request_id uuid not null default gen_random_uuid();
alter table public.strength_sets add unique(user_id,session_id,request_id);
grant insert(request_id) on public.strength_sets to authenticated;

create function public.strength_check_set(p_session uuid,p_set uuid,p_done boolean,p_revision integer)
returns void language plpgsql security invoker set search_path='' as $$
declare workout public.strength_sessions;
begin
 select * into strict workout from public.strength_sessions where user_id=auth.uid() and id=p_session for update;
 if workout.revision<>p_revision then raise exception 'Revision conflict' using errcode='40001'; end if;
 update public.strength_sets set done=p_done where user_id=auth.uid() and session_id=p_session and id=p_set;
 if not found then raise exception 'Unknown set'; end if;
 update public.strength_sessions set revision=revision+1,rest_until=case when p_done and state='active' then now()+make_interval(secs=>rest_seconds) end where id=p_session and user_id=auth.uid();
end $$;
revoke all on function public.strength_check_set(uuid,uuid,boolean,integer) from public,anon,service_role;
grant execute on function public.strength_check_set(uuid,uuid,boolean,integer) to authenticated;
