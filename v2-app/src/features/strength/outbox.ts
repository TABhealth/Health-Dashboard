import { put, get, keys, removeIfUnchanged } from './storage'
import type { Tables, TablesInsert, TablesUpdate } from '../../lib/database.types'
import type { AuthState } from '../auth/AuthContext'
type Entry = TablesInsert<'strength_sets'> & { request_id: string }
type Change = { before: Tables<'strength_sets'>; patch: TablesUpdate<'strength_sets'> | null }
export class StrengthConflict extends Error {
  constructor(
    readonly key: string,
    readonly pending: unknown,
  ) {
    super('Der gespeicherte Satz hat sich geändert. Prüfe den aktuellen Stand.')
  }
}
export function enqueue(owner: string, entry: Entry) {
  return put(owner + '/queue/' + entry.request_id, entry)
}
export async function enqueueChange(
  owner: string,
  before: Change['before'],
  patch: Change['patch'],
) {
  const key = owner + '/change/' + before.id
  const prior = await get<Change>(key)
  if (!prior) return put(key, { before, patch })
  if (
    !prior.patch ||
    Object.entries(prior.patch).some(
      ([field, value]) => before[field as keyof typeof before] !== value,
    )
  )
    throw new StrengthConflict(key, prior)
  return put(key, {
    before: prior.before,
    patch: patch === null ? null : { ...prior.patch, ...patch },
  })
}
export async function flushSets(client: AuthState['client'], owner: string) {
  const prefix = owner + '/queue/'
  const { data } = await client.auth.getSession()
  if (data.session?.user.id !== owner) throw Error('Sitzung abgelaufen.')
  const auth = 'Bearer ' + data.session.access_token
  for (const id of await keys()) {
    const key = String(id)
    if (key.startsWith(owner + '/change/')) {
      const change = await get<Change>(key)
      if (!change) continue
      const { before, patch } = change
      let q = (
        patch ? client.from('strength_sets').update(patch) : client.from('strength_sets').delete()
      )
        .eq('id', before.id)
        .eq('user_id', owner)
      for (const col of [
        'exercise',
        'position',
        'side',
        'kind',
        'kg',
        'reps',
        'seconds',
        'rpe',
        'rir',
        'notes',
        'done',
      ] as const) {
        const v = before[col]
        q = v === null ? q.is(col, null) : q.eq(col, v)
      }
      const result = await q.setHeader('Authorization', auth).select('id')
      if (result.error) throw Error('Änderung wartet auf Verbindung.')
      if (!result.data.length) {
        const latest = await client
          .from('strength_sets')
          .select('*')
          .eq('id', before.id)
          .eq('user_id', owner)
          .setHeader('Authorization', auth)
          .maybeSingle()
        if (
          latest.error ||
          (patch
            ? !latest.data ||
              !Object.entries(patch).every(([k, v]) => latest.data![k as keyof typeof before] === v)
            : !!latest.data)
        )
          throw new StrengthConflict(key, change)
      }
      await removeIfUnchanged(key, change)
      continue
    }
    if (!key.startsWith(prefix)) continue
    const entry = await get<Entry>(key)
    if (!entry) continue
    const result = await client.from('strength_sets').insert(entry).setHeader('Authorization', auth)
    if (result.error) {
      if (result.error.code !== '23505') throw Error('Satz wartet auf Synchronisierung.')
      const found = await client
        .from('strength_sets')
        .select('*')
        .eq('user_id', owner)
        .eq('request_id', entry.request_id)
        .eq('session_id', entry.session_id)
        .setHeader('Authorization', auth)
        .single()
      if (
        !found.data ||
        !Object.entries(entry).every(([k, v]) => found.data[k as keyof typeof found.data] === v)
      )
        throw new StrengthConflict(key, entry)
    }
    await removeIfUnchanged(key, entry)
  }
}
