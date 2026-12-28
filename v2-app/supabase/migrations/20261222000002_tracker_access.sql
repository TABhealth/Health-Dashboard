-- Existing identity-only helper, independent of routine data and auth schema ACLs.
grant execute on function public.health_os_v2_routine_caller_id() to hos_tracker_writer;
create policy health_mfa on public.activity_marks as restrictive to authenticated,hos_tracker_writer using(public.health_os_mfa_ok()) with check(public.health_os_mfa_ok());
create policy health_mfa on public.activity_trackers as restrictive to authenticated,hos_tracker_writer using(public.health_os_mfa_ok()) with check(public.health_os_mfa_ok());
create or replace function public.edit_tracker(p_owner uuid,p_id uuid,p_revision integer,p_action text,p_name text default null,p_day date default null)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=public.health_os_v2_routine_caller_id(); zone text;
begin
 if u is null or u is distinct from p_owner or public.health_os_mfa_ok() is not true then raise insufficient_privilege; end if;
 if p_action='create' and p_revision=0 then
 insert into public.activity_trackers(user_id,id,name) values(u,p_id,btrim(p_name));return;
 end if;
 update public.activity_trackers set revision=revision+1,
 name=case when p_action='rename' then btrim(p_name) else name end,
 archived=case when p_action in ('archive','restore') then p_action='archive' else archived end
 where user_id=u and id=p_id and revision=p_revision and (not archived or p_action in ('restore','delete','rename'));
 if not found then raise exception 'STALE' using errcode='40001'; end if;
 case
 when p_action='delete' then delete from public.activity_trackers where user_id=u and id=p_id;
 when p_action in ('mark','clear') then
 select timezone into strict zone from public.profiles where id=u;
 if p_day is null or not isfinite(p_day) or p_day>(clock_timestamp() at time zone zone)::date then raise exception 'DAY';end if;
 if p_action='mark' then insert into public.activity_marks values(u,p_id,p_day) on conflict do nothing;
 else delete from public.activity_marks where user_id=u and tracker_id=p_id and local_date=p_day;end if;
 when p_action in ('rename','archive','restore') then return;
 else raise exception 'ACTION';
 end case;
end$$;
