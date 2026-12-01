-- One transaction; existing exception triggers and RLS validate every selected routine.
create function public.health_os_v2_create_routine_pauses(p_routine_ids uuid[],p_start date,p_end date,p_kind text)
returns integer language plpgsql security invoker set search_path='' as $$
declare uid uuid:=auth.uid(); target uuid; total integer:=0;
begin
 if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_routine_ids is null or cardinality(p_routine_ids) not between 1 and 100 or array_position(p_routine_ids,null) is not null
   or cardinality(p_routine_ids)<>(select count(distinct x) from unnest(p_routine_ids)x)
   or p_start is null or p_end is null or p_end<p_start or p_kind is null or p_kind not in ('illness','holiday','pause') then
   raise exception 'Invalid pause selection' using errcode='22023'; end if;
 foreach target in array (select array_agg(x order by x) from unnest(p_routine_ids)x) loop
   perform 1 from public.routine_definitions where id=target and user_id=uid and is_active for update;
   if not found then raise exception 'Routine not available' using errcode='42501'; end if;
   insert into public.routine_exceptions(user_id,routine_id,starts_on,ends_on,kind) values(uid,target,p_start,p_end,p_kind);
   total:=total+1;
 end loop;
 return total;
end $$;
revoke all on function public.health_os_v2_create_routine_pauses(uuid[],date,date,text) from public,anon,service_role;
grant execute on function public.health_os_v2_create_routine_pauses(uuid[],date,date,text) to authenticated;
