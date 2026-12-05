-- Demo isolation. Mock rows retain their identity and original encryption context.
alter table imports_private.connections drop constraint connections_environment_check;
alter table imports_private.connections add check(environment in ('mock','withings-demo')), add column oauth_registration text not null default 'mock';
alter table imports_private.oauth_attempts
 add column environment text not null default 'mock' check(environment in ('mock','withings-demo')),
 add column registration text not null default 'mock' check(length(registration) between 1 and 64);
alter table imports_private.jobs add column history_end bigint check(history_end is null or history_end>=since_cursor);
grant insert(connection_id,request_id,connection_generation,since_cursor,history_end) on imports_private.jobs to health_os_oauth_rpc;
grant create on schema imports_private to health_os_oauth_rpc;
do $$ begin
 execute format('grant health_os_oauth_rpc,health_os_import_rpc to %I',current_user);
end $$;

create function imports_private.oauth_operation(p_op text,p_user uuid,p_session uuid,p_data jsonb,p_environment text,p_registration text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare a imports_private.oauth_attempts; c imports_private.connections; r imports_private.oauth_runtime;
 k imports_private.credentials; result uuid; j imports_private.jobs;
begin
 if p_user is null or p_session is null or p_op is null or jsonb_typeof(p_data) is distinct from 'object' then
  raise exception 'Invalid OAuth request' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,1333));
 if p_op='start' then
  update imports_private.oauth_attempts set phase='cancelled',ciphertext=null,nonce=null,key_version=null
   where environment=p_environment and user_id=p_user and phase not in ('completed','cancelled');
  insert into imports_private.oauth_attempts(environment,registration,user_id,session_id,handoff_hash,phase,expires_at)
   values(p_environment,p_registration,p_user,p_session,p_data->>'handoff_hash','handoff',now()+interval '60 seconds') returning id into result;
  return jsonb_build_object('id',result);
 end if;
 if p_op in ('handoff','consume','pending','complete') then
  select * into a from imports_private.oauth_attempts where environment=p_environment and registration=p_registration and id=(p_data->>'id')::uuid and user_id=p_user and session_id=p_session for update;
  if a.id is null or a.expires_at<=clock_timestamp() then raise exception 'OAuth expired or invalid' using errcode='22023'; end if;
  if p_op='handoff' and a.phase='handoff' and a.handoff_hash=p_data->>'handoff_hash' then
   update imports_private.oauth_attempts set phase='authorized',state_hash=p_data->>'state_hash',browser_hash=p_data->>'browser_hash',expires_at=now()+interval '10 minutes' where id=a.id;
  elsif p_op='consume' and a.phase='authorized' and a.state_hash=p_data->>'state_hash' and a.browser_hash=p_data->>'browser_hash' then
   update imports_private.oauth_attempts set phase='consumed' where id=a.id;
  elsif p_op='pending' and a.phase='consumed' then
   update imports_private.oauth_attempts set phase='pending',expires_at=least(now()+interval '10 minutes',(p_data->>'expires_at')::timestamptz),provider_user_id=p_data->>'provider_user_id',
    ciphertext=decode(p_data->>'ciphertext','hex'),nonce=decode(p_data->>'nonce','hex'),key_version=p_data->>'key_version',token_expires_at=(p_data->>'expires_at')::timestamptz
    where id=a.id;
   if p_data->>'ciphertext' is null or p_data->>'nonce' is null or p_data->>'provider_user_id' is null or p_data->>'key_version' is null or (p_data->>'expires_at')::timestamptz<=now() then
    raise exception 'Invalid token envelope' using errcode='22023'; end if;
  elsif p_op='complete' and a.phase='pending' then
   select * into c from imports_private.connections where user_id=p_user and provider='withings' and environment=p_environment for update;
   if c.id is not null and c.provider_user_id<>a.provider_user_id then raise exception 'Different provider account requires separate review' using errcode='40001'; end if;
   if c.id is null then
    insert into imports_private.connections(user_id,provider,environment,provider_user_id,oauth_registration) values(p_user,'withings',p_environment,a.provider_user_id,p_registration) returning * into c;
   else
    update imports_private.connections set oauth_registration=p_registration,enabled=true,generation=generation+1,updated_at=now() where id=c.id returning * into c;
    update imports_private.jobs set state='failed',error_code='disconnected',lease=null,lease_until=null where connection_id=c.id and state in ('queued','running','retry');
   end if;
   insert into imports_private.credentials(connection_id,ciphertext,nonce,key_version,token_generation,expires_at,encryption_context)
    values(c.id,a.ciphertext,a.nonce,a.key_version,1,a.token_expires_at,a.id)
    on conflict(connection_id) do update set ciphertext=excluded.ciphertext,nonce=excluded.nonce,key_version=excluded.key_version,token_generation=1,expires_at=excluded.expires_at,encryption_context=excluded.encryption_context,updated_at=now();
   insert into imports_private.oauth_runtime(connection_id,state) values(c.id,'active') on conflict(connection_id) do update set state='active',lease=null,lease_until=null,revision=oauth_runtime.revision+1;
   update imports_private.oauth_attempts set phase='completed',ciphertext=null,nonce=null,key_version=null where id=a.id;
  else raise exception 'OAuth proof rejected' using errcode='22023'; end if;
  return '{}'::jsonb;
 end if;
 if p_op='lookup' then
  -- Only Edge can look up an opaque handoff/state; no exposed table or browser polling ID.
  select * into a from imports_private.oauth_attempts where ((handoff_hash=p_data->>'handoff_hash' and phase='handoff') or (state_hash=p_data->>'state_hash' and phase='authorized')) and environment=p_environment and registration=p_registration;
  if a.id is null then raise exception 'OAuth proof rejected' using errcode='22023'; end if;
  return jsonb_build_object('id',a.id,'user',a.user_id,'session',a.session_id);
 end if;
 select * into c from imports_private.connections where user_id=p_user and provider='withings' and environment=p_environment for update;
 select * into r from imports_private.oauth_runtime where connection_id=c.id for update;
 if p_op='status' then
  return jsonb_build_object('state',case when c.oauth_registration<>p_registration and c.enabled then 'refresh_uncertain' else coalesce(r.state,'not_connected') end,'pending',exists(select 1 from imports_private.oauth_attempts where environment=p_environment and registration=p_registration and user_id=p_user and session_id=p_session and phase='pending' and expires_at>now()),
   'attempt',(select id from imports_private.oauth_attempts where environment=p_environment and registration=p_registration and user_id=p_user and session_id=p_session and phase='pending' and expires_at>now() order by created_at desc limit 1));
 end if;
 if c.oauth_registration<>p_registration and p_op<>'disconnect' then return '{}'::jsonb; end if;
 if p_environment='withings-demo' and p_op='credentials' then
  if c.id is null or not c.enabled or r.state<>'active' then return '{}'::jsonb; end if;
  select * into k from imports_private.credentials where connection_id=c.id;
  return jsonb_build_object('ciphertext',encode(k.ciphertext,'hex'),'nonce',encode(k.nonce,'hex'),
    'key_version',k.key_version,'context',k.encryption_context,'expires_at',k.expires_at);
 end if;
 if p_environment='withings-demo' and p_op='due' then
  if c.id is null or not c.enabled or r.state not in ('active','refreshing') then return '{}'::jsonb; end if;
  select * into j from imports_private.jobs where connection_id=c.id order by created_at desc,id desc limit 1 for update;
  if j.state in ('queued','running','retry') then
   if j.next_attempt_at>now() or j.lease_until>now() then return '{}'::jsonb; end if;
   return jsonb_build_object('job',j.id,'history_end',j.history_end);
  end if;
  if j.state='failed' and j.connection_generation=c.generation then return jsonb_build_object('paused',true); end if;
  if j.created_at>now()-interval '15 minutes' and j.connection_generation=c.generation then return '{}'::jsonb; end if;
  insert into imports_private.jobs(connection_id,request_id,connection_generation,since_cursor,history_end)
   values(c.id,gen_random_uuid(),c.generation,
    case when c.cursor=0 then (extract(epoch from now())::bigint-7776000) else greatest(0,c.cursor-300) end,
    case when c.cursor=0 then floor(extract(epoch from now()))::bigint end)
   returning * into j;
  return jsonb_build_object('job',j.id,'history_end',j.history_end);
 end if;
 if c.id is null then raise exception 'Connection unavailable' using errcode='22023'; end if;
 if p_op='disconnect' then
  update imports_private.connections set enabled=false,generation=generation+1,updated_at=now() where id=c.id;
  update imports_private.jobs set state='failed',error_code='disconnected',lease=null,lease_until=null,updated_at=now() where connection_id=c.id and state in ('queued','running','retry');
  delete from imports_private.credentials where connection_id=c.id;
  update imports_private.oauth_attempts set phase='cancelled',ciphertext=null,nonce=null,key_version=null where environment=p_environment and user_id=p_user and phase<>'completed';
  insert into imports_private.oauth_runtime(connection_id,state) values(c.id,'revocation_pending') on conflict(connection_id) do update set state='revocation_pending',lease=null,lease_until=null,revision=oauth_runtime.revision+1;
  return jsonb_build_object('provider_user_id',c.provider_user_id,'generation',c.generation+1);
 end if;
 if p_op='revoked' and r.state='revocation_pending' and c.generation=(p_data->>'generation')::integer then
  update imports_private.oauth_runtime set state='disconnected' where connection_id=c.id; return '{}'::jsonb;
 end if;
 if p_op='refresh_claim' then
  if not c.enabled or r.state not in ('active','refreshing') then raise exception 'Reconnect required' using errcode='40001'; end if;
  if r.state='refreshing' then
   if r.lease_until<=now() then
    update imports_private.oauth_runtime set state='refresh_uncertain',lease=null,lease_until=null where connection_id=c.id;
    return jsonb_build_object('uncertain',true);
   end if;
   return jsonb_build_object('busy',true);
  end if;
  select * into k from imports_private.credentials where connection_id=c.id;
  if k.connection_id is null then raise exception 'Reconnect required' using errcode='40001'; end if;
  update imports_private.oauth_runtime set state='refreshing',lease=(p_data->>'lease')::uuid,lease_until=now()+interval '30 seconds' where connection_id=c.id;
  return jsonb_build_object('ciphertext',encode(k.ciphertext,'hex'),'nonce',encode(k.nonce,'hex'),'key_version',k.key_version,'context',k.encryption_context,'generation',c.generation,'token_generation',k.token_generation);
 end if;
 if p_op in ('refresh_commit','refresh_uncertain') and c.enabled and r.state='refreshing' and r.lease=(p_data->>'lease')::uuid and c.generation=(p_data->>'generation')::integer then
  if p_op='refresh_commit' and r.lease_until>now() then
   if p_data->>'ciphertext' is null or p_data->>'nonce' is null or p_data->>'key_version' is null or p_data->>'context' is null or (p_data->>'expires_at') is null or (p_data->>'expires_at')::timestamptz<=now() then raise exception 'Invalid token envelope' using errcode='22023'; end if;
   update imports_private.credentials set ciphertext=decode(p_data->>'ciphertext','hex'),nonce=decode(p_data->>'nonce','hex'),key_version=p_data->>'key_version',encryption_context=(p_data->>'context')::uuid,expires_at=(p_data->>'expires_at')::timestamptz,token_generation=token_generation+1,updated_at=now() where connection_id=c.id;
   update imports_private.oauth_runtime set state='active',lease=null,lease_until=null,revision=revision+1 where connection_id=c.id;
  else update imports_private.oauth_runtime set state='refresh_uncertain',lease=null,lease_until=null where connection_id=c.id; end if;
  return '{}'::jsonb;
 end if;
 raise exception 'OAuth operation rejected' using errcode='40001';
end $$;

alter function imports_private.oauth_operation(text,uuid,uuid,jsonb,text,text) owner to health_os_oauth_rpc;
revoke all on function imports_private.oauth_operation(text,uuid,uuid,jsonb,text,text) from public,anon,authenticated,service_role;

create or replace function public.health_os_v2_oauth(p_op text,p_user uuid,p_session uuid,p_data jsonb default '{}'::jsonb)
returns jsonb language sql security definer set search_path='' as $$
 select imports_private.oauth_operation(p_op,p_user,p_session,p_data,'mock','mock')
$$;

grant create on schema public to health_os_oauth_rpc;
create function public.health_os_v2_demo_oauth(p_op text,p_user uuid,p_session uuid,p_data jsonb,p_registration text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_registration is null or p_registration !~ '^[a-f0-9]{64}$' then raise exception 'Invalid demo registration'; end if;
 return imports_private.oauth_operation(p_op,p_user,p_session,p_data,'withings-demo',p_registration);
end $$;
alter function public.health_os_v2_demo_oauth(text,uuid,uuid,jsonb,text) owner to health_os_oauth_rpc;
revoke all on function public.health_os_v2_demo_oauth(text,uuid,uuid,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.health_os_v2_demo_oauth(text,uuid,uuid,jsonb,text) to service_role;
revoke create on schema imports_private,public from health_os_oauth_rpc;

-- Extend the existing write path while retaining its validators, leases and receipts.
do $$ declare d text; original text:='''withings:''||c.provider_user_id||'':''||ext'; begin
 select pg_get_functiondef('public.health_os_v2_import_page(uuid,uuid,integer,integer,integer,bigint,jsonb)'::regprocedure) into d;
 if strpos(d,original)=0 then raise exception 'Unexpected import identity definition'; end if;
 d:=replace(d,original,'(case when c.environment=''withings-demo'' then ''withings:withings-demo:'' else ''withings:'' end)||c.provider_user_id||'':''||ext');
 original:='greatest(cursor,least(coalesce(j.watermark,p_watermark),p_watermark,floor(extract(epoch from now()))::bigint))';
 if strpos(d,original)=0 then raise exception 'Unexpected import cursor definition'; end if;
 d:=replace(d,original,'greatest(cursor,least(j.history_end,coalesce(j.watermark,p_watermark),p_watermark,floor(extract(epoch from now()))::bigint))');
 execute d;
end $$;
do $$ begin
 execute format('revoke health_os_oauth_rpc,health_os_import_rpc from %I',current_user);
 if has_function_privilege('anon','public.health_os_v2_demo_oauth(text,uuid,uuid,jsonb,text)','execute')
 or has_function_privilege('authenticated','public.health_os_v2_demo_oauth(text,uuid,uuid,jsonb,text)','execute')
 or not has_function_privilege('service_role','public.health_os_v2_demo_oauth(text,uuid,uuid,jsonb,text)','execute')
 then raise exception 'Unexpected demo RPC rights'; end if;
end $$;
