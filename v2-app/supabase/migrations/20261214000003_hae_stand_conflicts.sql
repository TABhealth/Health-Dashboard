-- No backfill. Legacy failures without detail stay unclassified.
alter table hae_private.tokens drop constraint tokens_check,
 add constraint hae_failure_reason_check check (failed_reason is null or
 (failed_status is not distinct from 422 and failed_reason in
 ('INVALID_JSON','INVALID_STRUCTURE','SOURCE_MISSING','SOURCE_NOT_SELECTED','MULTIPLE_SOURCES','INVALID_TIMESTAMP','INVALID_AGGREGATE_BOUNDARY','INVALID_UNIT','INVALID_VALUE','UNSUPPORTED_METRIC','EMPTY_EXPORT','BATCH_LIMIT','AMBIGUOUS_IDENTITY','UNSUPPORTED_DATA_TYPE'))
 or (failed_status is not distinct from 409 and failed_reason in
 ('REVIEW_PENDING','STREAM_CONFLICT','SOURCE_CONFLICT','SUPERSEDED_VALUE','OVERLAPPING_DEVICE','AMBIGUOUS','MULTIPLE_SOURCES','INVALID_READING','SPLIT_REVIEW','STALE_REVIEW','UNIQUE_CONFLICT','REFERENCE_CONFLICT')));

-- A retry of a daily packet may list metrics in another order. Compare all
-- normalized rows including multiplicity. Keep the original approval snapshot.
do $migration$
declare
 original text := pg_get_functiondef('hae_private.process(text,jsonb,uuid)'::regprocedure);
 revised text;
begin
 revised:=replace(original,'(pending.packet<>p_rows or pending.changes<>diff)',
 $replacement$(pending.changes<>diff or (pending.packet<>p_rows and (
    t.kind<>'aggregate' or
    (select jsonb_agg(x order by x) from jsonb_array_elements(pending.packet) x)
    is distinct from (select jsonb_agg(x order by x) from jsonb_array_elements(p_rows) x)
  )))$replacement$);
 if original=revised then raise exception 'UNEXPECTED_PROCESS_VERSION'; end if;
 execute revised;
end$migration$;
