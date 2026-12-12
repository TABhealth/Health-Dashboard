-- Extend the existing owner-scoped report with already imported workout performance.
-- Read-only projection; no backfill and no additional health-data storage.
grant health_os_hae to postgres;
grant create on schema public to health_os_hae;
do $$
declare definition text:=pg_get_functiondef('public.apple_health_report(date,date)'::regprocedure);
begin
 if position('select at,ends,stage,zone,source,value,metric,local_date as day from hae_private.readings' in definition)=0 then raise exception 'Unexpected report definition'; end if;
 definition:=replace(definition,
 'select at,ends,stage,zone,source,value,metric,local_date as day from hae_private.readings',
 'select at,ends,stage,zone,source,value,metric,local_date as day, identity,
 (select coalesce(jsonb_object_agg(metric,jsonb_build_object(''value'',value,''unit'',unit)),''{}''::jsonb)
 from hae_private.readings p where p.owner=r.owner and p.identity=r.identity and p.metric in
 (''workout_distance'',''workout_active_energy'',''workout_ascent'',''workout_descent'',''workout_average_speed'',''workout_max_speed'')) as performance,
 (select avg(value) from hae_private.readings h where h.owner=r.owner and h.metric=''workout_series_heartRateData_Avg''
 and starts_with(h.identity,r.identity||''/'')) as heart_rate
 from hae_private.readings r');
 execute definition;
end$$;
revoke create on schema public from health_os_hae;
revoke health_os_hae from postgres;
