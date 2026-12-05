-- Apply separately after Cloud approval, API verification and Vault configuration.
-- Required extensions: pg_cron, pg_net, supabase_vault. No credential values here.
do $$
begin
 if (select count(*) from vault.secrets where name='withings_demo_schedule_secret') <> 1 then
  raise exception 'Set the dedicated schedule secret in Vault first';
 end if;
 if exists(select 1 from cron.job where jobname='health-os-withings-demo') then
  raise exception 'Demo schedule already exists';
 end if;
end $$;

select cron.schedule('health-os-withings-demo','*/2 * * * *',$job$
 select net.http_post(
  url := 'https://xdldkdhzybggvtvkvedt.supabase.co/functions/v1/withings-demo/sync',
  headers := jsonb_build_object('Content-Type','application/json','x-withings-schedule-secret',
    (select decrypted_secret from vault.decrypted_secrets where name='withings_demo_schedule_secret')),
  body := '{}'::jsonb,
  timeout_milliseconds := 55000
 );
$job$);
