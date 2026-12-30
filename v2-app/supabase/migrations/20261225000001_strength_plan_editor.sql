-- Use the existing snapshot id as an optimistic version. No session writes or backfill.
do $migration$
begin
grant health_os_strength_edit to postgres;
grant create on schema public to health_os_strength_edit;
create function public.strength_save_plan(p_name text,p_sets jsonb,p_previous uuid default null)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare
 u uuid:=public.health_os_v2_routine_caller_id();
 src uuid:=gen_random_uuid();
 tid uuid;
 created timestamptz:=now();
 item jsonb;
 n integer:=0;
begin
 if u is null then raise insufficient_privilege; end if;
 if jsonb_typeof(p_sets) is distinct from 'array' or jsonb_array_length(p_sets) not between 1 and 1000
 or nullif(btrim(p_name),'') is null then raise invalid_parameter_value; end if;
 if p_previous is not null then
   delete from public.strength_templates where id=p_previous and user_id=u
     returning source_id,created_at into src,created;
   if not found then raise exception 'STALE_TEMPLATE' using errcode='40001'; end if;
 end if;
 insert into public.strength_templates(user_id,source_id,name,created_at)
 values(u,src,btrim(p_name),created) returning id into tid;
 for item in select value from jsonb_array_elements(p_sets) loop
   if jsonb_typeof(item->'exercise') is distinct from 'string'
     or length(btrim(item->>'exercise')) not between 1 and 150
     or item->>'kind' not in ('normal','warmup','drop','failure')
     or item->>'side' not in ('left','right','both')
     or (item->>'kg')::numeric not between 0 and 5000
     or (item->>'reps')::integer not between 0 and 10000
     or (item->>'seconds')::integer not between 0 and 86400
   then raise invalid_parameter_value; end if;
   insert into public.strength_template_sets
   (user_id,template_id,ordinal,exercise,position,side,kind,kg,reps,seconds)
   values(u,tid,n+1,item->>'exercise',n,item->>'side',coalesce(item->>'kind','normal'),
     (item->>'kg')::numeric,(item->>'reps')::integer,(item->>'seconds')::integer);
   n:=n+1;
 end loop;
 return tid;
end $fn$;
revoke all on function public.strength_save_plan(text,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function public.strength_save_plan(text,jsonb,uuid) to authenticated;
alter function public.strength_save_plan(text,jsonb,uuid) owner to health_os_strength_edit;
revoke create on schema public from health_os_strength_edit;
revoke health_os_strength_edit from postgres;
notify pgrst,'reload schema';
end $migration$;
