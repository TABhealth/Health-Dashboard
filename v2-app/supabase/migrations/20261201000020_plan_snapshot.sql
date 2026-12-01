create function public.health_os_v2_plan_snapshot(p_start date,p_end date) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end) or p_end<p_start or p_end-p_start>3660 then raise exception 'Invalid range' using errcode='22023'; end if;
 with latest as (
   select distinct on (coalesce(instance_id,task_id)) * from public.routine_status_events where user_id=auth.uid() order by coalesce(instance_id,task_id),revision desc
 ), moves as (
   select distinct on (coalesce(instance_id,task_id)) coalesce(instance_id,task_id) id,moved_to_date from public.routine_status_events where user_id=auth.uid() and status='moved' order by coalesce(instance_id,task_id),revision desc
 ), instances as (
   select i.*,coalesce(m.moved_to_date,i.local_date) effective_date from public.routine_instances i left join moves m on m.id=i.id where i.user_id=auth.uid() and (i.local_date between p_start and p_end or coalesce(m.moved_to_date,i.local_date) between p_start and p_end) limit 5001
 ), tasks as (
   select t.*,coalesce(m.moved_to_date,t.local_date) effective_date from public.routine_tasks t left join moves m on m.id=t.id where t.user_id=auth.uid() and (t.local_date between p_start and p_end or coalesce(m.moved_to_date,t.local_date) between p_start and p_end) limit 5001
 )
 select jsonb_build_object(
 'profile',(select to_jsonb(p) from public.profiles p where id=auth.uid()),
 'settings',(select to_jsonb(s) from public.user_settings s where user_id=auth.uid()),
 'definitions',(select coalesce(jsonb_agg(d),'[]') from (select * from public.routine_definitions where user_id=auth.uid() limit 5001)d),
 'versions',(select coalesce(jsonb_agg(v),'[]') from (select * from public.routine_versions where user_id=auth.uid() and (effective_from<=p_end or id in(select version_id from instances)) limit 5001)v),
 'instances',(select coalesce(jsonb_agg(i),'[]') from instances i),
 'tasks',(select coalesce(jsonb_agg(t),'[]') from tasks t),
 'events',(select coalesce(jsonb_agg(e),'[]') from latest e where instance_id in(select id from instances) or task_id in(select id from tasks)),
 'exceptions',(select coalesce(jsonb_agg(e),'[]') from (select * from public.routine_current_exceptions where user_id=auth.uid() and starts_on<=p_end and ends_on>=p_start limit 5001)e)) into result;
 if exists(select 1 from jsonb_each(result) x where jsonb_typeof(x.value)='array' and jsonb_array_length(x.value)>5000) then raise exception 'Plan exceeds limit' using errcode='22023'; end if;
 return result;
end $$;
revoke all on function public.health_os_v2_plan_snapshot(date,date) from public,anon,service_role;
grant execute on function public.health_os_v2_plan_snapshot(date,date) to authenticated;
