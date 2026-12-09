alter table public.strength_sessions add column template_name text check(length(trim(template_name)) between 1 and 150);
grant update(template_name) on public.strength_sessions to authenticated;

create function public.strength_start_template(p_source uuid,p_zone text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare source public.strength_sessions; new_id uuid;
begin
 select * into strict source from public.strength_sessions where user_id=auth.uid() and id=p_source and template_name is not null for share;
 insert into public.strength_sessions(title,timezone) values(source.template_name,p_zone) returning id into new_id;
 insert into public.strength_sets(session_id,exercise,position,side,kind,kg,reps,seconds,rpe,rir,notes)
 select new_id,exercise,position,side,kind,kg,reps,seconds,null,null,null from public.strength_sets
 where user_id=auth.uid() and session_id=p_source order by position,id;
 return new_id;
end $$;
create table public.strength_exercises (
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 name text not null check(length(trim(name)) between 1 and 150),
 modality text not null check(modality in ('external','body','assisted','timed','other')),
 primary_muscle text check(length(primary_muscle)<=100),
 secondary_muscle text check(length(secondary_muscle)<=100),
 primary key(user_id,name)
);
create table public.strength_goals (
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 weekly smallint check(weekly between 1 and 100),
 yearly smallint check(yearly between 1 and 5000)
);
alter table public.strength_exercises enable row level security;
alter table public.strength_goals enable row level security;
revoke all on public.strength_exercises,public.strength_goals from public,anon,authenticated,service_role;
grant select,insert(name,modality,primary_muscle,secondary_muscle),update(modality,primary_muscle,secondary_muscle) on public.strength_exercises to authenticated;
grant select,insert(weekly,yearly),update(weekly,yearly) on public.strength_goals to authenticated;
create policy own_strength_exercises on public.strength_exercises to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy own_strength_goals on public.strength_goals to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
revoke all on function public.strength_start_template(uuid,text) from public,anon,service_role;
grant execute on function public.strength_start_template(uuid,text) to authenticated;
