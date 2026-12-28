import { adjustments, bodyProjection } from '../adjustments/model.ts'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../lib/database.types'
import { currentMeasurements, type BodySnapshot, type Measurement } from './model.ts'

type Functions = Database['public']['Functions']
export type MeasurementInput = Functions['health_os_v2_save_body_measurement']['Args']
type NullableSettingsField =
  'p_height_cm' | 'p_target_weight_kg' | 'p_target_date' | 'p_start_date' | 'p_baseline_weight_kg'
export type SettingsInput = Omit<
  Functions['health_os_v2_save_body_settings']['Args'],
  NullableSettingsField
> & {
  [K in NullableSettingsField]: Functions['health_os_v2_save_body_settings']['Args'][K] | null
}
export class BodyError extends Error {
  code: string
  constructor(code: string) {
    super(
      code === '40001'
        ? 'Die Daten wurden auf einem anderen Gerät geändert. Der aktuelle Stand wird neu geladen. Bitte prüfe ihn vor einer erneuten Änderung.'
        : code === '22023' || code === '23514' || code === '23505'
          ? 'Bitte die Messwerte, Datumsangaben und Ziele prüfen. Es wurde nichts gespeichert.'
          : code === 'AUTH' || code === '42501'
            ? 'Bitte melde dich erneut an.'
            : 'Die Daten konnten nicht verarbeitet werden. Bitte Verbindung prüfen und erneut versuchen.',
    )
    this.code = code
  }
}
export function createBodyService(client: SupabaseClient<Database>, expectedOwner?: string) {
  async function identity() {
    const { data: sessionData, error: sessionError } = await client.auth.getSession()
    const session = sessionData.session
    if (sessionError || !session || (expectedOwner && session.user.id !== expectedOwner))
      throw new BodyError('AUTH')
    const { data, error } = await client.auth.getUser(session.access_token)
    if (error || !data.user || data.user.id !== session.user.id) throw new BodyError('AUTH')
    // Bind this operation to the SDK session checked above. A concurrent account switch
    // must not send an old account's draft with the new account's token. Memory only.
    return { owner: data.user.id, authorization: `Bearer ${session.access_token}` }
  }
  return {
    async load(): Promise<BodySnapshot> {
      const { owner, authorization } = await identity()
      // Explicit pagination avoids PostgREST's default row limit silently losing history.
      const versions: Measurement[] = []
      let cursor: string | undefined
      for (;;) {
        let query = client
          .from('body_measurement_versions')
          .select('*,body_measurement_values(*)')
          .eq('user_id', owner)
          .order('id')
          .limit(500)
          .setHeader('Authorization', authorization)
        if (cursor) query = query.gt('id', cursor)
        const { data, error } = await query
        if (error) throw new BodyError(error.code)
        versions.push(...data)
        if (data.length < 500) break
        cursor = data[data.length - 1].id
      }
      const settings = []
      let revisionCursor: number | undefined
      for (;;) {
        let query = client
          .from('body_setting_versions')
          .select('*')
          .eq('user_id', owner)
          .order('revision', { ascending: false })
          .limit(500)
          .setHeader('Authorization', authorization)
        if (revisionCursor) query = query.lt('revision', revisionCursor)
        const { data, error } = await query
        if (error) throw new BodyError(error.code)
        settings.push(...data)
        if (data.length < 500) break
        revisionCursor = data[data.length - 1].revision
      }
      const changes = versions.some((m) => m.source !== 'manual')
        ? await adjustments(client, owner, 'body', undefined, undefined, authorization)
        : []
      const projection = bodyProjection(versions, changes)
      return {
        versions: projection.versions,
        current: currentMeasurements(projection.versions),
        settings,
        adjustments: projection.points,
      }
    },
    async saveMeasurement(input: MeasurementInput) {
      const { authorization } = await identity()
      const { data, error } = await client
        .rpc('health_os_v2_save_body_measurement', input)
        .setHeader('Authorization', authorization)
      if (error) throw new BodyError(error.code)
      return data
    },
    async saveSettings(input: SettingsInput) {
      const { authorization } = await identity()
      // pg introspection does not represent nullable function arguments; SQL validates nulls.
      const { data, error } = await client
        .rpc(
          'health_os_v2_save_body_settings',
          input as Functions['health_os_v2_save_body_settings']['Args'],
        )
        .setHeader('Authorization', authorization)
      if (error) throw new BodyError(error.code)
      return data
    },
  }
}
