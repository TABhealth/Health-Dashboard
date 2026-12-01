-- PostgreSQL requires UPDATE privilege for SELECT FOR UPDATE. Limit that grant
-- to the identifier; the RPC never updates it and no API role can assume this role.
revoke update on public.routine_definitions from health_os_routine_rpc;
grant update (id) on public.routine_definitions to health_os_routine_rpc;
