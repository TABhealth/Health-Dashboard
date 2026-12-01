-- Defer parent checks so deletion of an Auth account can cascade through all owned rows.
-- API users still have no DELETE rights on historical tables.
alter table public.routine_instances
  drop constraint routine_instances_version_id_routine_id_user_id_fkey,
  add constraint routine_instances_version_owner_fkey
    foreign key (version_id, routine_id, user_id)
    references public.routine_versions(id, routine_id, user_id)
    deferrable initially deferred;

alter table public.routine_status_events
  drop constraint routine_status_events_instance_id_user_id_fkey,
  drop constraint routine_status_events_task_id_user_id_fkey,
  add constraint routine_status_events_instance_owner_fkey
    foreign key (instance_id, user_id) references public.routine_instances(id, user_id)
    deferrable initially deferred,
  add constraint routine_status_events_task_owner_fkey
    foreign key (task_id, user_id) references public.routine_tasks(id, user_id)
    deferrable initially deferred;
