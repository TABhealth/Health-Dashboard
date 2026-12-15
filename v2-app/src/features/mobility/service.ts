import { Temporal } from '@js-temporal/polyfill'
import type { AuthState } from '../auth/AuthContext'
import type { Data, Exercise, Program, Session } from './model'
type Client = AuthState['client']
export async function readMobility(client: Client, owner: string) {
  const [snapshot, profile] = await Promise.all([
    client.rpc('mobility_snapshot', {}),
    client.from('profiles').select('timezone').eq('id', owner).single(),
  ])
  if (snapshot.error || !snapshot.data || !profile.data) throw Error('load')
  return {
    data: snapshot.data as unknown as Data,
    today: Temporal.Now.plainDateISO(profile.data.timezone).toString(),
  }
}
export type Change =
  | { exercise: Exercise }
  | { program: Omit<Program, 'starts_on'> }
  | { session: Session; deleted?: boolean }
export async function record(client: Client, owner: string, change: Change) {
  if ((await client.auth.getSession()).data.session?.user.id !== owner) throw Error('session')
  if ('exercise' in change) return client.from('mobility_exercises').insert(change.exercise)
  if ('program' in change) return client.from('mobility_programs').insert(change.program)
  const { id, revision, program_id, program_revision, seconds, skipped, local_date } =
    change.session
  return client.from('mobility_sessions').insert({
    id,
    revision,
    program_id,
    program_revision,
    seconds,
    skipped,
    local_date,
    deleted: change.deleted ?? false,
  })
}
