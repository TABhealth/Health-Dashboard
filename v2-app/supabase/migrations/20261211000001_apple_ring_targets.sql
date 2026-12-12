-- No backfill. Ring targets are personal and unset until explicitly saved.
alter table public.apple_health_goals
 add column move_kcal integer check(move_kcal between 1 and 100000),
 add column exercise_minutes integer check(exercise_minutes between 1 and 1440),
 add column stand_hours integer check(stand_hours between 1 and 24);
grant update(move_kcal,exercise_minutes,stand_hours) on public.apple_health_goals to health_os_hae;

create table public.apple_ring_history (
 user_id uuid not null references public.apple_health_goals(user_id) on delete cascade,
 revision integer not null check(revision>0),
 changed_at timestamptz not null default clock_timestamp(),
 move_kcal integer check(move_kcal between 1 and 100000),
 exercise_minutes integer check(exercise_minutes between 1 and 1440),
 stand_hours integer check(stand_hours between 1 and 24),
 primary key(user_id,revision)
);
alter table public.apple_ring_history enable row level security;
revoke all on public.apple_ring_history from public,anon,authenticated,service_role;
grant select on public.apple_ring_history to authenticated;
grant insert(user_id,revision,move_kcal,exercise_minutes,stand_hours) on public.apple_ring_history to health_os_hae;
create policy ring_history_read on public.apple_ring_history for select to authenticated using(user_id=(select auth.uid()));
create policy ring_history_append on public.apple_ring_history for insert to health_os_hae with check(user_id=public.health_os_v2_routine_caller_id());

-- Reuse the existing revision check and row lock. Older clients preserve the new fields.
create function public.save_apple_targets(p_revision integer,p_sleep integer,p_steps integer,p_minutes integer,
 p_move integer,p_exercise integer,p_stand integer) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=public.health_os_v2_routine_caller_id();
begin
 if u is null then raise insufficient_privilege; end if;
 perform public.save_apple_goals(p_revision,p_sleep,p_steps,p_minutes);
 update public.apple_health_goals set move_kcal=p_move,exercise_minutes=p_exercise,stand_hours=p_stand
 where user_id=u and revision=p_revision+1 and
 (move_kcal,exercise_minutes,stand_hours) is distinct from (p_move,p_exercise,p_stand);
 if found then
 insert into public.apple_ring_history(user_id,revision,move_kcal,exercise_minutes,stand_hours)
 values(u,p_revision+1,p_move,p_exercise,p_stand);
 end if;
end$$;
revoke all on function public.save_apple_targets(integer,integer,integer,integer,integer,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.save_apple_targets(integer,integer,integer,integer,integer,integer,integer) to authenticated;
grant health_os_hae to postgres;
grant create on schema public to health_os_hae;
alter function public.save_apple_targets(integer,integer,integer,integer,integer,integer,integer) owner to health_os_hae;
revoke create on schema public from health_os_hae;
revoke health_os_hae from postgres;
