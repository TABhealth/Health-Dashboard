import type { Tables } from '../../lib/database.types'
export type Change = Tables<'routine_category_changes'>
type Version = Pick<Tables<'routine_versions'>, 'effective_from' | 'category'>
export function categoryAt(version: Version, day: string, changes: Change[] = []) {
  let latest: Change | undefined
  for (const change of changes) {
    if (
      change.effective_day <= day &&
      version.effective_from <= change.through_version &&
      (!latest || latest.revision < change.revision)
    )
      latest = change
  }
  return latest?.category ?? version.category
}
