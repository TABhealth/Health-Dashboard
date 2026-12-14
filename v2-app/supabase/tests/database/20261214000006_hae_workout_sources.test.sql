begin;
select no_plan();
insert into auth.users(id) values ('de000001-0000-4000-8000-000000000001');
set local role authenticated;
set local request.jwt.claim.sub='de000001-0000-4000-8000-000000000001';
select ok(public.hae_issue(repeat('5',64),'QA','Europe/Berlin',2,'sample',array['workouts']) is not null,'scoped token');
set local role service_role;
select public.hae_commit(repeat('5',64),'[{"metric":"workout_duration","source":"QA1","kind":"sample","unit":"s","at":"2026-01-02T10:00:00Z","end":"2026-01-02T10:30:00Z","value":1700,"stage":"Run","external_id":"12345678-1000-4000-8000-000000000001"}]');
select public.hae_commit(repeat('5',64),'[{"metric":"workout_duration","source":"QA1","kind":"sample","unit":"s","at":"2026-01-04T10:00:00Z","end":"2026-01-04T10:30:00Z","value":1700,"stage":"Run","external_id":"12345678-1000-4000-8000-000000000003"}]');
reset role;
-- Legacy 202 snapshot from a different source followed by an unrelated later session.
insert into hae_private.reviews(id,owner,access_id,packet,changes)
select 'de000001-0000-4000-8000-000000000003',t.owner,t.id,p.packet,
 (select jsonb_agg(jsonb_build_object('metric',x->>'metric','day','2026-01-03','source','QA2',
 'before',null,'after',x->'value','unit',x->>'unit','previous','QA1','revision',null,'bound','QA1',
 'at',extract(epoch from (x->>'at')::timestamptz)) order by x->>'metric') from jsonb_array_elements(p.packet) x)
from hae_private.tokens t cross join (select '[{"metric":"workout_duration","source":"QA2","kind":"sample","unit":"s","at":"2026-01-03T10:00:00Z","end":"2026-01-03T10:30:00Z","value":1700,"stage":"Run","external_id":"12345678-1000-4000-8000-000000000002"},{"metric":"workout_active_energy","source":"QA2","kind":"sample","unit":"kcal","at":"2026-01-03T10:00:00Z","end":"2026-01-03T10:30:00Z","value":222,"stage":"Run","external_id":"12345678-1000-4000-8000-000000000002"}]'::jsonb packet) p
where t.owner='de000001-0000-4000-8000-000000000001';
set local role authenticated;
set local request.jwt.claim.sub='de000001-0000-4000-8000-000000000002';
select throws_ok($$select public.hae_review('de000001-0000-4000-8000-000000000003',true)$$,'PT409','STALE_REVIEW','foreign approval blocked');
set local request.jwt.claim.sub='de000001-0000-4000-8000-000000000001';
select lives_ok($$select public.hae_review('de000001-0000-4000-8000-000000000003',true)$$,'older pending workout can still be approved');
select is(public.hae_status()->'reviews','[]'::jsonb,'consumed once');
select throws_ok($$select public.hae_review('de000001-0000-4000-8000-000000000003',true)$$,'PT409','STALE_REVIEW','double submit rejected');
select is(jsonb_array_length(public.hae_status()->'streams'),2,'distinct workout origins');
select is(jsonb_array_length(public.apple_health_report('2026-01-01','2026-01-05')->'workouts'),3,'all independent sessions retained');
select is(public.apple_health_report('2026-01-01','2026-01-05')#>>'{workouts,1,performance,workout_active_energy,value}','222','correct workout association');
set local role service_role;
select public.hae_commit(repeat('5',64),'[{"metric":"workout_duration","source":"QA2","kind":"sample","unit":"s","at":"2026-01-03T10:00:00Z","end":"2026-01-03T10:30:00Z","value":1700,"stage":"Run","external_id":"12345678-1000-4000-8000-000000000002"},{"metric":"workout_active_energy","source":"QA2","kind":"sample","unit":"kcal","at":"2026-01-03T10:00:00Z","end":"2026-01-03T10:30:00Z","value":222,"stage":"Run","external_id":"12345678-1000-4000-8000-000000000002"}]');
select throws_ok($$select public.hae_commit(repeat('5',64),'[{"metric":"workout_duration","source":"QA1","kind":"sample","unit":"s","at":"2026-01-03T10:00:00Z","end":"2026-01-03T10:30:00Z","value":1700,"stage":"Run","external_id":"12345678-1000-4000-8000-000000000002"},{"metric":"workout_active_energy","source":"QA2","kind":"sample","unit":"kcal","at":"2026-01-03T10:00:00Z","end":"2026-01-03T10:30:00Z","value":222,"stage":"Run","external_id":"12345678-1000-4000-8000-000000000002"}]');$$,'PT409','AMBIGUOUS','no contradictory energy source');
select throws_ok($$select public.hae_commit(repeat('5',64),'[{"metric":"workout_duration","source":"QA3","kind":"sample","unit":"s","at":"2026-01-03T10:00:00Z","end":"2026-01-03T10:30:00Z","value":1700,"stage":"Run","external_id":"12345678-1000-4000-8000-000000000002"},{"metric":"workout_active_energy","source":"QA3","kind":"sample","unit":"kcal","at":"2026-01-03T10:00:00Z","end":"2026-01-03T10:30:00Z","value":222,"stage":"Run","external_id":"12345678-1000-4000-8000-000000000002"}]');$$,'PT409','SOURCE_CONFLICT','UUID cannot be reassigned');
select throws_ok($$select public.hae_commit(repeat('5',64),'[{"metric":"workout_duration","source":"QA2","kind":"sample","unit":"s","at":"2026-01-03T10:00:00Z","end":"2026-01-03T10:30:00Z","value":1700,"stage":"Run","external_id":"12345678-1000-4000-8000-000000000009"},{"metric":"workout_active_energy","source":"QA2","kind":"sample","unit":"kcal","at":"2026-01-03T10:00:00Z","end":"2026-01-03T10:30:00Z","value":222,"stage":"Run","external_id":"12345678-1000-4000-8000-000000000009"}]');$$,'PT409','SOURCE_CONFLICT','same start cannot be counted twice');
select throws_ok($$select public.hae_commit(repeat('5',64),'[{"metric":"workout_active_energy","source":"QA2","kind":"sample","unit":"kcal","at":"2026-01-03T10:00:00Z","value":222,"external_id":"12345678-1000-4000-8000-000000000004"}]')$$,'PT409','AMBIGUOUS','no orphan performance');
set local role authenticated;
select is(public.hae_status()#>>'{runs,0,repeated}','2','idempotent');
select * from finish();
rollback;
