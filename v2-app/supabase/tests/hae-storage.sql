-- Same row layout and indexes as the live table, session-local and rolled back.
begin;
create temporary table hae_sample (like hae_private.readings including all);
insert into hae_sample(owner,metric,identity,source,kind,at,zone,local_date,value,unit)
select '00000000-0000-4000-8000-000000000001','step_count',extract(epoch from t)::text,'Synthetic Watch','aggregate',t,'Europe/Berlin',(t at time zone 'Europe/Berlin')::date,20,'count'
from generate_series('2026-01-01'::timestamptz,'2026-01-01'::timestamptz+interval '99999 minutes',interval '1 minute') t;
select count(*) as synthetic_rows,pg_total_relation_size('hae_sample') as table_and_indexes_bytes,pg_database_size(current_database()) as local_database_bytes from hae_sample;
rollback;
