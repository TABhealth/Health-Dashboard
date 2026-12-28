import type { Data } from './model'
import type { Timer } from './Training'
const prefix = 'health-os-mobility/'
export const keyFor = (owner: string) => prefix + owner
export function purgeRuns(owner?: string) {
  try {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith(prefix) && key !== keyFor(owner ?? '')) sessionStorage.removeItem(key)
  } catch {
    /* Blocked tab storage must never interrupt sign-out. */
  }
}
export function recover(owner: string, data: Data) {
  const key = keyFor(owner)
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return
    const { id, day, programId, revision, timer } = JSON.parse(raw) as {
      id: string
      day: string
      programId: string
      revision: number
      timer: Timer
    }
    const program = data.programs.find((p) => p.id === programId && p.revision === revision)
    if (
      program &&
      !data.sessions.some((s) => s.id === id) &&
      /^[0-9a-f-]{36}$/.test(id) &&
      /^\d{4}-\d{2}-\d{2}$/.test(day) &&
      Number.isInteger(timer.index) &&
      timer.index >= 0 &&
      timer.index <= program.steps.length &&
      Number.isFinite(timer.remaining) &&
      timer.remaining >= 0 &&
      timer.remaining <= (program.steps[timer.index]?.seconds ?? 0) * 1000 &&
      (timer.until === null || Number.isFinite(timer.until)) &&
      Array.isArray(timer.skipped) &&
      timer.skipped.every((i) => Number.isInteger(i) && i >= 0 && i < timer.index) &&
      new Set(timer.skipped).size === timer.skipped.length
    )
      return { program, id, day, timer }
    sessionStorage.removeItem(key)
  } catch {
    return
  }
}
