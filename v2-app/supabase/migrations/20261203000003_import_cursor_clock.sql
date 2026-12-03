-- Do not let an allowed provider clock skew push the persisted cursor into the future.
do $$ begin execute format('grant health_os_import_rpc to %I',current_user); end $$;
do $$ declare d text; begin
 select pg_get_functiondef('public.health_os_v2_import_page(uuid,uuid,integer,integer,integer,bigint,jsonb)'::regprocedure) into d;
 if position('least(coalesce(watermark,p_watermark),p_watermark)' in d)=0
  or position('least(coalesce(j.watermark,p_watermark),p_watermark)' in d)=0 then raise exception 'Unexpected cursor definition'; end if;
 d:=replace(d,'least(coalesce(watermark,p_watermark),p_watermark)',
  'least(coalesce(watermark,p_watermark),p_watermark,floor(extract(epoch from now()))::bigint)');
 d:=replace(d,'least(coalesce(j.watermark,p_watermark),p_watermark)',
  'least(coalesce(j.watermark,p_watermark),p_watermark,floor(extract(epoch from now()))::bigint)');
 execute d;
end $$;
do $$ begin execute format('revoke health_os_import_rpc from %I',current_user); end $$;
