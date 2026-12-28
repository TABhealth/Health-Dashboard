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
