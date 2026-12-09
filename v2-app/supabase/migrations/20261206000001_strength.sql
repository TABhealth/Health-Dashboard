create table public.strength_sessions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 title text not null check(length(trim(title)) between 1 and 150),
 started_at timestamptz not null default now(),
 timezone text not null check(public.health_os_v2_is_valid_timezone(timezone)),
 state text not null default 'active' check(state in ('active','paused','completed')),
 running_since timestamptz default now(),
 elapsed_seconds integer not null default 0 check(elapsed_seconds >= 0),
 rest_seconds integer not null default 90 check(rest_seconds between 0 and 3600),
 rest_until timestamptz,
 revision integer not null default 1,
 check ((state='active') = (running_since is not null)),
 unique(user_id,id)
);
create unique index strength_one_open on public.strength_sessions(user_id) where state <> 'completed';
create table public.strength_sets (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid(),
 session_id uuid not null,
 foreign key(user_id,session_id) references public.strength_sessions(user_id,id) on delete cascade,
 exercise text not null check(length(trim(exercise)) between 1 and 150),
 position integer not null check(position>=0),
 side text check(side in ('left','right','both')),
 kind text not null default 'normal' check(kind in ('normal','warmup','drop','failure')),
 kg numeric check(kg between 0 and 5000),
 reps integer check(reps between 0 and 10000),
 seconds integer check(seconds between 0 and 86400),
 rpe numeric check(rpe between 0 and 10),
 rir numeric check(rir between 0 and 10),
 notes text check(length(notes)<=4000),
 done boolean not null default false
);
create index strength_sets_order on public.strength_sets(user_id,session_id,position);
alter table public.strength_sessions enable row level security;
alter table public.strength_sets enable row level security;
revoke all on public.strength_sessions,public.strength_sets from public,anon,authenticated,service_role;
grant select,insert(title,timezone),update(title,state,running_since,elapsed_seconds,rest_seconds,rest_until,revision) on public.strength_sessions to authenticated;
grant select,insert(session_id,exercise,position,side,kind,kg,reps,seconds,rpe,rir,notes,done),update(exercise,position,side,kind,kg,reps,seconds,rpe,rir,notes,done),delete on public.strength_sets to authenticated;
create policy own_strength_sessions on public.strength_sessions to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy own_strength_sets on public.strength_sets to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
