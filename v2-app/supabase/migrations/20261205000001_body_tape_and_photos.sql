-- Private tape history and monthly private photo slots. No backfill or objects.
create table public.body_tape_points (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  label text not null check (label = btrim(label) and char_length(label) between 1 and 60),
  unique(id,user_id)
);
create unique index body_tape_point_label on public.body_tape_points(user_id,lower(label));

create table public.body_tape_entries (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  preset text check (preset in ('chest','waist','abdomen','hips','shoulders',
    'upper-arm-left','upper-arm-right','forearm-left','forearm-right',
    'thigh-left','thigh-right','calf-left','calf-right')),
  point_id uuid,
  local_date date not null check(local_date between date '1900-01-01' and date '9999-12-31'),
  timezone text not null check(public.health_os_v2_is_valid_timezone(timezone)),
  cm numeric not null check(cm between 0.1 and 500 and scale(cm)<=1),
  revision int not null default 1 check(revision>0),
  updated_at timestamptz not null default now(),
  check ((preset is null) <> (point_id is null)),
  foreign key(point_id,user_id) references public.body_tape_points(id,user_id)
);
create index body_tape_entries_owner_date on public.body_tape_entries(user_id,local_date,id);

alter table public.body_tape_points enable row level security;
alter table public.body_tape_entries enable row level security;
revoke all on public.body_tape_points,public.body_tape_entries from public,anon,authenticated,service_role;
grant select on public.body_tape_points,public.body_tape_entries to authenticated;
grant insert(label),update(label) on public.body_tape_points to authenticated;
create policy tape_point_read on public.body_tape_points for select to authenticated using(user_id=(select auth.uid()));
create policy tape_point_create on public.body_tape_points for insert to authenticated with check(user_id=(select auth.uid()));
create policy tape_point_rename on public.body_tape_points for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy tape_entry_read on public.body_tape_entries for select to authenticated using(user_id=(select auth.uid()));
grant select,insert,update on public.body_tape_entries to health_os_body_rpc;
create policy tape_entry_rpc on public.body_tape_entries to health_os_body_rpc
  using(user_id=(select public.health_os_v2_routine_caller_id()))
  with check(user_id=(select public.health_os_v2_routine_caller_id()));

create function public.health_os_v2_save_tape_entry(p_id uuid,p_revision int,p_date date,p_cm numeric,p_preset text,p_point uuid,p_timezone text)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid := public.health_os_v2_routine_caller_id();
begin
 if u is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_revision=0 then
  insert into public.body_tape_entries(id,user_id,preset,point_id,local_date,timezone,cm)
   values(p_id,u,p_preset,p_point,p_date,p_timezone,p_cm)
   on conflict(id) do nothing;
  if found then return; end if;
  if exists(select 1 from public.body_tape_entries where id=p_id and user_id=u
    and revision=1 and local_date=p_date and cm=p_cm and timezone=p_timezone
    and preset is not distinct from p_preset and point_id is not distinct from p_point) then return; end if;
 else
  update public.body_tape_entries set cm=p_cm,local_date=p_date,revision=revision+1,updated_at=now()
   where id=p_id and user_id=u and revision=p_revision and (preset is not distinct from p_preset)
     and (point_id is not distinct from p_point);
  if found then return; end if;
 end if;
 raise exception 'Measurement changed or unavailable' using errcode='40001';
end $$;
grant create on schema public to health_os_body_rpc;
do $$ begin execute format('grant health_os_body_rpc to %I',current_user); end $$;
alter function public.health_os_v2_save_tape_entry(uuid,int,date,numeric,text,uuid,text) owner to health_os_body_rpc;
revoke all on function public.health_os_v2_save_tape_entry(uuid,int,date,numeric,text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.health_os_v2_save_tape_entry(uuid,int,date,numeric,text,uuid,text) to authenticated;
do $$ begin execute format('revoke health_os_body_rpc from %I',current_user); end $$;
revoke create on schema public from health_os_body_rpc;

create table public.body_tape_routines (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 routine_id uuid not null,
 foreign key(routine_id,user_id) references public.routine_definitions(id,user_id) on delete cascade
);
alter table public.body_tape_routines enable row level security;
revoke all on public.body_tape_routines from public,anon,authenticated,service_role;
grant select,insert(routine_id) on public.body_tape_routines to authenticated;
create policy tape_routine_read on public.body_tape_routines for select to authenticated using(user_id=(select auth.uid()));
create policy tape_routine_insert on public.body_tape_routines for insert to authenticated with check(user_id=(select auth.uid()));
create function public.health_os_v2_create_tape_routine(p_month_day smallint)
returns uuid language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); result uuid; local_today date;
begin
 if u is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_month_day is null or p_month_day not between 1 and 28 then raise exception 'Invalid monthly day' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,145));
 select routine_id into result from public.body_tape_routines where user_id=u;
 if found then return result; end if;
 select (now() at time zone timezone)::date into strict local_today from public.profiles where id=u;
 result:=public.health_os_v2_create_routine(
  p_effective_from=>local_today, p_title=>'Körpermaße erfassen', p_category=>'Körperentwicklung',
  p_recurrence_kind=>'monthly',p_month_day=>p_month_day,p_day_period=>'anytime');
 insert into public.body_tape_routines(routine_id) values(result);
 return result;
end $$;
revoke all on function public.health_os_v2_create_tape_routine(smallint) from public,anon,authenticated,service_role;
grant execute on function public.health_os_v2_create_tape_routine(smallint) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('body-progress-photos','body-progress-photos',false,524288,array['image/jpeg']);

-- A photo is a single object, so creation/deletion requires no second database write.
-- Private exact path: validated owner UID/month/perspective.jpg. No overwrite.
create policy body_photo_read on storage.objects for select to authenticated
 using(bucket_id='body-progress-photos' and split_part(name,'/',1)=(select auth.uid())::text);
create policy body_photo_upload on storage.objects for insert to authenticated
 with check(bucket_id='body-progress-photos' and split_part(name,'/',1)=(select auth.uid())::text
  and name ~ '^[0-9a-f-]{36}/[0-9]{4}-(0[1-9]|1[0-2])/(front|side|back)[.]jpg$');
create policy body_photo_delete on storage.objects for delete to authenticated
 using(bucket_id='body-progress-photos' and split_part(name,'/',1)=(select auth.uid())::text);
