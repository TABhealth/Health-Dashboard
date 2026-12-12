-- No implicit broad grants for legacy tokens. Preserve history, require reissue.
do $$ begin if exists(select from hae_private.tokens where revoked is null) then raise exception 'REVIEW_EXISTING_TOKENS'; end if; end $$;
alter table hae_private.tokens add column scopes text[] not null default '{}',
 add constraint hae_scope_check check((revoked is not null or cardinality(scopes)>0) and cardinality(scopes)<=7
 and scopes <@ array['steps','activity','fitness','sleep','vitals','workouts','body']::text[]);
drop function public.hae_issue(text,text,text,integer,text);
create function public.hae_issue(p_digest text,p_source text,p_zone text,p_version integer,p_kind text,p_scopes text[],p_replace uuid default null)
 returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=public.health_os_v2_routine_caller_id(); result uuid;
begin
 if u is null or p_scopes is null or array_ndims(p_scopes) is distinct from 1 or array_position(p_scopes,null) is not null then raise exception 'INVALID_ACCESS'; end if;
 perform set_config('hae.owner',u::text,true);
 perform pg_advisory_xact_lock(hashtextextended(u::text,419));
 if p_replace is not null then
 update hae_private.tokens set revoked=clock_timestamp() where id=p_replace and owner=u and revoked is null and
 (source,zone,version,kind,scopes)=(p_source,p_zone,p_version,p_kind,p_scopes);
 if not found then raise sqlstate 'PT409' using message='TOKEN_CONFLICT'; end if;
 end if;
 if (select count(*) from hae_private.tokens where owner=u and revoked is null and expires>now())>=20
 or (select count(*) from hae_private.tokens where owner=u and created>now()-interval '1 hour')>=40 then raise sqlstate 'PT429' using message='TOKEN_LIMIT'; end if;
 insert into hae_private.tokens(owner,digest,source,zone,version,kind,scopes)
 values(u,p_digest,p_source,p_zone,p_version,p_kind,p_scopes) returning id into result;
 return result;
end$$;
revoke all on function public.hae_issue(text,text,text,integer,text,text[],uuid) from public,anon,authenticated,service_role;
grant execute on function public.hae_issue(text,text,text,integer,text,text[],uuid) to authenticated;

-- One persistent minute window per account, one bounded bucket for invalid credentials.
create table hae_private.requests(
 bucket text primary key, window_start timestamptz not null, used int not null check(used>0),
 owner uuid references auth.users on delete cascade,
 check(bucket=coalesce(owner::text,'invalid'))
);
alter table hae_private.requests enable row level security;
revoke all on hae_private.requests from public,anon,authenticated,service_role;
grant select,insert,update(window_start,used) on hae_private.requests to health_os_hae;
create policy request_worker on hae_private.requests to health_os_hae
 using (bucket=current_setting('hae.bucket',true)) with check(bucket=current_setting('hae.bucket',true));
grant health_os_hae to postgres;
grant create on schema public to health_os_hae;
create or replace function public.hae_lookup(p_digest text) returns jsonb language plpgsql security definer set search_path='' as $$
declare t hae_private.tokens; b text; n int; ts timestamptz:=date_trunc('minute',clock_timestamp());
begin
 perform set_config('hae.digest',p_digest,true);
 select * into t from hae_private.tokens where digest=p_digest and revoked is null and expires>clock_timestamp();
 b:=coalesce(t.owner::text,'invalid');
 perform set_config('hae.bucket',b,true);
 insert into hae_private.requests as q(bucket,window_start,used,owner) values(b,ts,1,t.owner)
 on conflict(bucket) do update set window_start=greatest(q.window_start,ts),
 used=case when q.window_start<ts then 1 else q.used+1 end
 where q.window_start<ts or q.used<case when t.owner is null then 120 else 60 end returning used into n;
 if not found then return jsonb_build_object('limited',true); end if;
 if t.owner is null then return null; end if;
 return jsonb_build_object('owner',t.owner,'source',t.source,'version',t.version,'kind',t.kind,'timezone',t.zone);
end$$;

create function hae_private.metric_scope(m text) returns text language sql immutable set search_path='' as $$
 select case when m='step_count' then 'steps'
 when m in ('weight','body_fat_percentage','lean_body_mass','body_mass_index','height','waist_circumference') then 'body'
 when m='vo2_max' then 'fitness'
 when starts_with(m,'sleep_analysis') then 'sleep'
 when starts_with(m,'workout_') then 'workouts'
 when m=any(array['heart_rate_min','heart_rate_max','heart_rate_avg','resting_heart_rate','heart_rate_variability','respiratory_rate','oxygen_saturation','walking_heart_rate_average','recovery_hrv','heart_rate_recovery_one_minute','atrial_fibrillation_burden','apple_sleeping_wrist_temperature','basal_body_temperature','breathing_disturbances','forced_expiratory_volume_1','forced_vital_capacity','peripheral_perfusion_index','peak_expiratory_flow_rate','blood_glucose','body_temperature','blood_pressure_systolic','blood_pressure_diastolic']) then 'vitals'
 when m=any(array['active_energy','apple_exercise_time','apple_stand_hour','apple_stand_time','apple_move_time','walking_running_distance','cycling_distance','swimming_distance','flights_climbed','basal_energy_burned','running_ground_contact_time','running_stride_length','running_vertical_oscillation','stair_speed_up','stair_speed_down','six_minute_walking_test_distance','distance_downhill_snow_sports','wheelchair_distance','push_count','swimming_stroke_count','cycling_cadence','cycling_functional_threshold_power','cycling_power','running_power','cycling_speed','running_speed','physical_effort','underwater_depth','walking_speed','walking_step_length','walking_asymmetry_percentage','walking_double_support_percentage']) then 'activity'
 end
$$;
revoke all on function hae_private.metric_scope(text) from public,anon,authenticated,service_role;
grant execute on function hae_private.metric_scope(text) to health_os_hae;
alter function public.hae_issue(text,text,text,integer,text,text[],uuid) owner to health_os_hae;
do $$
declare original text; revised text;
begin
 original:=pg_get_functiondef('public.hae_commit(text,jsonb)'::regprocedure);
 revised:=replace(original,'if r.source is distinct from t.source', $patch$
 if not coalesce(hae_private.metric_scope(r.metric)=any(t.scopes),false) then raise sqlstate 'PT403' using message='SCOPE_DENIED'; end if;
 if r.source is distinct from t.source$patch$);
 if original=revised then raise exception 'MISSING_COMMIT_GUARD'; end if;
 execute revised;
 original:=pg_get_functiondef('public.hae_status()'::regprocedure);
 revised:=replace(original,'''id'',id,''source'',source','''id'',id,''expires'',expires,''scopes'',scopes,''kind'',kind,''zone'',zone,''version'',version,''source'',source');
 if original=revised then raise exception 'MISSING_STATUS'; end if;
 execute revised;
end$$;
revoke create on schema public from health_os_hae;
revoke health_os_hae from postgres;
