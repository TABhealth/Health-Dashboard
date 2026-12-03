-- Forward-only refinement of the newly applied local import foundation. No data backfill.
revoke delete on imports_private.connections,imports_private.jobs,imports_private.records from health_os_import_rpc;
revoke update,delete on imports_private.page_receipts from health_os_import_rpc;
revoke all on imports_private.credentials from health_os_import_rpc;
grant select(connection_id),delete on imports_private.credentials to health_os_import_rpc;
-- Preserve function identity, owner and ACL while tightening source/checkpoint validation.
do $$ begin execute format('grant health_os_import_rpc to %I',current_user); end $$;
do $$ declare d text; begin
 select pg_get_functiondef('public.health_os_v2_import_claim(uuid,uuid)'::regprocedure) into d;
 if position('''revision'',j.page_revision' in d)=0 then raise exception 'Unexpected claim definition'; end if;
 execute replace(d,'''revision'',j.page_revision','''revision'',j.page_revision,''failures'',j.failures');
 select pg_get_functiondef('public.health_os_v2_import_page(uuid,uuid,integer,integer,integer,bigint,jsonb)'::regprocedure) into d;
 if position('canonical::text' in d)=0 or position('if rowhash=prior.payload_hash then continue; end if;' in d)=0 then raise exception 'Unexpected page definition'; end if;
 d:=replace(d,'canonical::text','(canonical-''source_modified'')::text');
 d:=replace(d,'modified is null or created is null','modified is null or modified>p_watermark or created is null');
 d:=replace(d,'if rowhash=prior.payload_hash then continue; end if;',
  'if rowhash=prior.payload_hash then update imports_private.records set source_modified=modified,updated_at=now() where connection_id=c.id and external_id=ext; continue; end if;');
 execute d;
end $$;
do $$ begin execute format('revoke health_os_import_rpc from %I',current_user); end $$;
