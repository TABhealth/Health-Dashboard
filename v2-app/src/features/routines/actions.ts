import type { createRoutineService } from './service'
import type { Activity } from './engine'
export async function setActivity(
  service: ReturnType<typeof createRoutineService>,
  plan: { timezone: string; weekStartsOn: number },
  a: Activity,
  status: Activity['status'],
  move?: string,
) {
  if (a.automatic) throw Error('Modulgebundene Aktivität')
  let id = a.instanceId
  if (!id && !a.taskId) {
    const m = await service.materialize({
      p_routine_id: a.routineId!,
      p_version_id: a.versionId!,
      p_local_date: a.date,
      p_timezone: plan.timezone,
      p_week_starts_on: plan.weekStartsOn,
    })
    if (!m.ok) return m
    id = m.data.id
  }
  return service.changeStatus({
    p_instance_id: id ?? null,
    p_task_id: a.taskId ?? null,
    p_status: status,
    p_moved_to_date: move ?? null,
    p_expected_revision: a.revision ?? 0,
    p_client_request_id: crypto.randomUUID(),
  })
}
