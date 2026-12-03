-- Reserve one stable group per external source record for later import RPCs.
-- Subsequent revisions can carry the same external identity; no imports/backfill here.
create unique index body_external_group_identity
 on public.body_measurement_versions(user_id,source,external_id)
 where external_id is not null and revision=1;
