begin;
select no_plan();
select ok(not has_table_privilege('authenticated','hae_private.requests','UPDATE'),'no client reset');
select ok(not has_function_privilege('authenticated','public.hae_lookup(text)','execute'),'no client lookup');
select ok(not has_function_privilege('anon','public.hae_issue(text,text,text,integer,text,text[],uuid)','execute'),'no anonymous issue');
select ok(not exists(select from pg_class c where relnamespace='public'::regnamespace and relkind in ('r','p') and relrowsecurity and not exists(select from pg_policy where polrelid=c.oid and polname='health_mfa' and not polpermissive)),'MFA across public RLS');
select ok(exists(select from pg_policy where polrelid='storage.objects'::regclass and polname='health_mfa' and not polpermissive),'Storage MFA');
insert into auth.users(id) values ('de112200-0000-4400-8000-000000000022');
set local role authenticated;
set local request.jwt.claim.sub='de112200-0000-4400-8000-000000000022';
select throws_ok($$select public.hae_issue(repeat('c',64),'QA','UTC',2,'aggregate',array['other'])$$,'23514',null,'unknown scopes rejected');
select lives_ok($$select public.hae_issue(repeat('c',64),'QA','UTC',2,'aggregate',array['steps'])$$,'steps allowed');
reset role;
insert into hae_private.requests values ('invalid',now()+interval '2 minutes',119,null),
('de112200-0000-4400-8000-000000000022',now()+interval '2 minutes',59,'de112200-0000-4400-8000-000000000022')
on conflict(bucket) do update set used=excluded.used,window_start=excluded.window_start;
set local role service_role;
select ok(public.hae_lookup(repeat('b',64)) is null,'invalid credential');
select ok(public.hae_lookup(repeat('b',64))->>'limited'='true','invalid quota');
select ok(public.hae_lookup(repeat('c',64))->>'owner'='de112200-0000-4400-8000-000000000022','last allowed');
select ok(public.hae_lookup(repeat('c',64))->>'limited'='true','account quota');
reset role;
select * from finish();
rollback;
