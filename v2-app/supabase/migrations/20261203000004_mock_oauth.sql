-- Module 1.3.3: private local-mock OAuth state machine. No backfill or token creation.
create role health_os_oauth_rpc nologin noinherit nobypassrls;
grant usage on schema public,imports_private to health_os_oauth_rpc;
alter table imports_private.credentials add column encryption_context uuid;
create table imports_private.oauth_attempts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 session_id uuid not null, handoff_hash text not null unique check(handoff_hash ~ '^[a-f0-9]{64}$'),
 state_hash text unique check(state_hash ~ '^[a-f0-9]{64}$'), browser_hash text check(browser_hash ~ '^[a-f0-9]{64}$'),
 phase text not null check(phase in ('handoff','authorized','consumed','pending','completed','cancelled')),
 expires_at timestamptz not null, provider_user_id text check(provider_user_id ~ '^[1-9][0-9]{0,18}$'),
 ciphertext bytea, nonce bytea, key_version text, token_expires_at timestamptz,
 created_at timestamptz not null default now(),
 check(ciphertext is null or octet_length(ciphertext)>=16),check(nonce is null or octet_length(nonce)=12),
 check(key_version is null or key_version ~ '^[a-zA-Z0-9_-]{1,100}$')
);
create index oauth_owner on imports_private.oauth_attempts(user_id,session_id);
create table imports_private.oauth_runtime (
 connection_id uuid primary key references imports_private.connections(id) on delete cascade,
 state text not null check(state in ('active','refreshing','refresh_uncertain','disconnected','revocation_pending')),
 lease uuid, lease_until timestamptz, revision integer not null default 1 check(revision>0),
 check((lease is null)=(lease_until is null))
);
alter table imports_private.oauth_attempts enable row level security;
alter table imports_private.oauth_runtime enable row level security;
revoke all on imports_private.oauth_attempts,imports_private.oauth_runtime from public,anon,authenticated,service_role;
grant select,insert,update on imports_private.oauth_attempts,imports_private.oauth_runtime to health_os_oauth_rpc;
grant select,insert,update on imports_private.connections to health_os_oauth_rpc;
grant select,insert,update,delete on imports_private.credentials to health_os_oauth_rpc;
grant select,update on imports_private.jobs to health_os_oauth_rpc;
create policy oauth_only on imports_private.oauth_attempts to health_os_oauth_rpc using(true) with check(true);
create policy oauth_only on imports_private.oauth_runtime to health_os_oauth_rpc using(true) with check(true);
create policy oauth_only on imports_private.connections to health_os_oauth_rpc using(true) with check(true);
create policy oauth_only on imports_private.credentials to health_os_oauth_rpc using(true) with check(true);
create policy oauth_only on imports_private.jobs to health_os_oauth_rpc using(true) with check(true);

-- Service-only capability: Edge verifies JWT and derives user/session, never from browser JSON.
-- All operations for one owner are serialized; network calls happen outside transactions.
create function public.health_os_v2_oauth(p_op text,p_user uuid,p_session uuid,p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a imports_private.oauth_attempts; c imports_private.connections; r imports_private.oauth_runtime;
 k imports_private.credentials; result uuid;
begin
 if p_user is null or p_session is null or p_op is null or jsonb_typeof(p_data)<>'object' then
  raise exception 'Invalid OAuth request' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,1333));
 if p_op='start' then
  update imports_private.oauth_attempts set phase='cancelled',ciphertext=null,nonce=null,key_version=null
   where user_id=p_user and phase not in ('completed','cancelled');
  insert into imports_private.oauth_attempts(user_id,session_id,handoff_hash,phase,expires_at)
   values(p_user,p_session,p_data->>'handoff_hash','handoff',now()+interval '60 seconds') returning id into result;
  return jsonb_build_object('id',result);
 end if;
 if p_op in ('handoff','consume','pending','complete') then
  select * into a from imports_private.oauth_attempts where id=(p_data->>'id')::uuid and user_id=p_user and session_id=p_session for update;
  if a.id is null or a.expires_at<=clock_timestamp() then raise exception 'OAuth expired or invalid' using errcode='22023'; end if;
  if p_op='handoff' and a.phase='handoff' and a.handoff_hash=p_data->>'handoff_hash' then
   update imports_private.oauth_attempts set phase='authorized',state_hash=p_data->>'state_hash',browser_hash=p_data->>'browser_hash',expires_at=now()+interval '10 minutes' where id=a.id;
  elsif p_op='consume' and a.phase='authorized' and a.state_hash=p_data->>'state_hash' and a.browser_hash=p_data->>'browser_hash' then
   update imports_private.oauth_attempts set phase='consumed' where id=a.id;
  elsif p_op='pending' and a.phase='consumed' then
   update imports_private.oauth_attempts set phase='pending',provider_user_id=p_data->>'provider_user_id',
    ciphertext=decode(p_data->>'ciphertext','hex'),nonce=decode(p_data->>'nonce','hex'),key_version=p_data->>'key_version',token_expires_at=(p_data->>'expires_at')::timestamptz
    where id=a.id;
   if p_data->>'ciphertext' is null or p_data->>'nonce' is null or p_data->>'provider_user_id' is null or p_data->>'key_version' is null or (p_data->>'expires_at')::timestamptz<=now() then
    raise exception 'Invalid token envelope' using errcode='22023'; end if;
  elsif p_op='complete' and a.phase='pending' then
   select * into c from imports_private.connections where user_id=p_user and provider='withings' and environment='mock' for update;
   if c.id is not null and c.provider_user_id<>a.provider_user_id then raise exception 'Different provider account requires separate review' using errcode='40001'; end if;
   if c.id is null then
    insert into imports_private.connections(user_id,provider,environment,provider_user_id) values(p_user,'withings','mock',a.provider_user_id) returning * into c;
   else
    update imports_private.connections set enabled=true,generation=generation+1,updated_at=now() where id=c.id returning * into c;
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
  select * into a from imports_private.oauth_attempts where
   (handoff_hash=p_data->>'handoff_hash' and phase='handoff') or (state_hash=p_data->>'state_hash' and phase='authorized');
  if a.id is null then raise exception 'OAuth proof rejected' using errcode='22023'; end if;
  return jsonb_build_object('id',a.id,'user',a.user_id,'session',a.session_id);
 end if;
 select * into c from imports_private.connections where user_id=p_user and provider='withings' and environment='mock' for update;
 select * into r from imports_private.oauth_runtime where connection_id=c.id for update;
 if p_op='status' then
  return jsonb_build_object('state',coalesce(r.state,'not_connected'),'pending',exists(select 1 from imports_private.oauth_attempts where user_id=p_user and session_id=p_session and phase='pending' and expires_at>now()),
   'attempt',(select id from imports_private.oauth_attempts where user_id=p_user and session_id=p_session and phase='pending' and expires_at>now() order by created_at desc limit 1));
 end if;
 if c.id is null then raise exception 'Connection unavailable' using errcode='22023'; end if;
 if p_op='disconnect' then
  update imports_private.connections set enabled=false,generation=generation+1,updated_at=now() where id=c.id;
  update imports_private.jobs set state='failed',error_code='disconnected',lease=null,lease_until=null,updated_at=now() where connection_id=c.id and state in ('queued','running','retry');
  delete from imports_private.credentials where connection_id=c.id;
  update imports_private.oauth_attempts set phase='cancelled',ciphertext=null,nonce=null,key_version=null where user_id=p_user and phase<>'completed';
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
grant create on schema public to health_os_oauth_rpc;
do $$ begin
 execute format('grant health_os_oauth_rpc to %I',current_user);
 alter function public.health_os_v2_oauth(text,uuid,uuid,jsonb) owner to health_os_oauth_rpc;
 -- User-approved correction of this new unpublished migration: finish ACLs while
 -- the migration executor still has the temporary owner membership.
 revoke all on function public.health_os_v2_oauth(text,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
 grant execute on function public.health_os_v2_oauth(text,uuid,uuid,jsonb) to service_role;
 execute format('revoke health_os_oauth_rpc from %I',current_user);
end $$;
revoke create on schema public from health_os_oauth_rpc;
