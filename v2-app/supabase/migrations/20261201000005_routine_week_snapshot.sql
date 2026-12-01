-- This foundation is not yet in use: refuse to invent historical week settings.
do $$ begin
  if exists (select 1 from public.routine_instances) then
    raise exception 'Existing instances require an explicit reviewed week-start backfill';
  end if;
end $$;

alter table public.routine_instances
  add column week_starts_on smallint not null check (week_starts_on between 0 and 6);
