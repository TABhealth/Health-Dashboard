create role hos_tracker_writer nologin nobypassrls;
grant hos_tracker_writer to postgres;
grant usage on schema public, auth to hos_tracker_writer;
grant execute on function auth.uid(), public.health_os_mfa_ok() to hos_tracker_writer;
grant select(id,timezone) on public.profiles to hos_tracker_writer;
create policy tracker_zone on public.profiles for select to hos_tracker_writer using(id=auth.uid() and public.health_os_mfa_ok());

create table public.activity_trackers(
 user_id uuid references auth.users on delete cascade,
 id uuid not null,
 name text not null check(length(name) between 1 and 80 and name ~ '[^[:space:]]'),
 archived boolean not null default false,
 revision integer not null default 1,
 primary key(user_id,id)
);
create table public.activity_marks(
 user_id uuid, tracker_id uuid, local_date date check(isfinite(local_date)),
 primary key(user_id,tracker_id,local_date),
 foreign key(user_id,tracker_id) references public.activity_trackers on delete cascade
);
alter table public.activity_trackers enable row level security;
alter table public.activity_marks enable row level security;
revoke all on public.activity_trackers,public.activity_marks from public,anon,authenticated,service_role;
grant select on public.activity_trackers,public.activity_marks to authenticated;
grant select,insert,delete on public.activity_trackers,public.activity_marks to hos_tracker_writer;
grant update(name,archived,revision) on public.activity_trackers to hos_tracker_writer;
create policy tracker_owner on public.activity_trackers to authenticated,hos_tracker_writer using(user_id=auth.uid() and public.health_os_mfa_ok()) with check(user_id=auth.uid() and public.health_os_mfa_ok());
create policy mark_owner on public.activity_marks to authenticated,hos_tracker_writer using(user_id=auth.uid() and public.health_os_mfa_ok()) with check(user_id=auth.uid() and public.health_os_mfa_ok());

create function public.edit_tracker(p_owner uuid,p_id uuid,p_revision integer,p_action text,p_name text default null,p_day date default null)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); zone text;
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
revoke all on function public.edit_tracker from public,anon,authenticated,service_role;
grant execute on function public.edit_tracker to authenticated;
grant create on schema public to hos_tracker_writer;
alter function public.edit_tracker owner to hos_tracker_writer;
revoke create on schema public from hos_tracker_writer;

-- Accept original layouts and layouts with an independently movable supplement list. No backfill.
create or replace function public.validate_preferences() returns trigger language plpgsql set search_path='' as $$
declare sections text[]:=array['metrics','routines','body','activity','nutrition','strength','sync'];
 metrics text[]:=array['weight','sleep','resting-heart-rate','hrv','steps','energy','distance','vo2'];
 last_rev int;
begin
 if tg_table_name='goal_changes' then
  if pg_trigger_depth()<>2 then raise insufficient_privilege;end if;
  return new;
 end if;
 if new.user_id is distinct from auth.uid() or not public.health_os_mfa_ok() then raise insufficient_privilege;end if;
 if tg_table_name='dashboard_layouts' then
  if new.revision<>coalesce(old.revision,0)+1 then raise exception 'STALE' using errcode='40001';end if;
  if 'tracker'=any(new.sections) then sections:=array_append(sections,'tracker');end if;
  if 'supplements'=any(new.sections) then sections:=array_append(sections,'supplements');end if;
  if not (new.sections @> sections and cardinality(new.sections)=cardinality(sections) and array_ndims(new.sections)=1
   and new.metrics @> metrics and cardinality(new.metrics)=cardinality(metrics) and array_ndims(new.metrics)=1
   and new.hidden <@ (sections||metrics) and coalesce(array_ndims(new.hidden),1)=1 and cardinality(new.hidden)<cardinality(sections)+cardinality(metrics)
   and exists(select from unnest(sections) s where not (s=any(new.hidden)) and (s<>'metrics' or not new.hidden @> metrics)))
  then raise exception 'LAYOUT' using errcode='23514';end if;
  new.updated_at:=clock_timestamp();
 else
  perform pg_advisory_xact_lock(hashtextextended('adjustment'||new.user_id::text,0));
  select max(revision) into last_rev from public.measurement_adjustments where user_id=new.user_id and domain=new.domain and local_date=new.local_date and item=new.item;
  if new.revision<>coalesce(last_rev,0)+1 then raise exception 'STALE' using errcode='40001';end if;
 end if;
 return new;
end$$;
revoke all on function public.validate_preferences() from public,anon,authenticated,service_role;
