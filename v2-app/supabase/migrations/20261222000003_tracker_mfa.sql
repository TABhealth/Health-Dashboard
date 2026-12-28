grant health_os_hae to postgres;
grant execute on function public.health_os_mfa_ok() to hos_tracker_writer;
revoke health_os_hae from postgres;
