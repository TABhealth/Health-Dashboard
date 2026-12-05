import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../lib/database.types'

export const tapePresets = {
  chest: 'Brust',
  waist: 'Taille',
  abdomen: 'Bauch',
  hips: 'Hüfte',
  shoulders: 'Schultern',
  'upper-arm-left': 'Oberarm links',
  'upper-arm-right': 'Oberarm rechts',
  'forearm-left': 'Unterarm links',
  'forearm-right': 'Unterarm rechts',
  'thigh-left': 'Oberschenkel links',
  'thigh-right': 'Oberschenkel rechts',
  'calf-left': 'Wade links',
  'calf-right': 'Wade rechts',
} as const
export type TapeEntry = Database['public']['Tables']['body_tape_entries']['Row']
export type TapePoint = Database['public']['Tables']['body_tape_points']['Row']

export function parseCentimeters(value: string) {
  const text = value.trim().replace(',', '.')
  if (!/^\d{1,3}(?:\.\d)?$/.test(text)) return null
  const cm = Number(text)
  return cm >= 0.1 && cm <= 500 ? cm : null
}

export function createTapeService(client: SupabaseClient<Database>, owner: string) {
  async function authorization() {
    const { data } = await client.auth.getSession()
    if (data.session?.user.id !== owner) throw Error('Sitzung abgelaufen.')
    return `Bearer ${data.session.access_token}`
  }
  return {
    async points() {
      const token = await authorization()
      const { data, error } = await client
        .from('body_tape_points')
        .select()
        .eq('user_id', owner)
        .setHeader('Authorization', token)
        .order('label')
      if (error) throw error
      return data
    },
    async history(point: string) {
      const entries: TapeEntry[] = []
      for (;;) {
        const token = await authorization()
        let query = client.from('body_tape_entries').select().eq('user_id', owner)
        query = Object.hasOwn(tapePresets, point)
          ? query.eq('preset', point)
          : query.eq('point_id', point)
        const last = entries.at(-1)
        if (last)
          query = query.or(
            `local_date.gt.${last.local_date},and(local_date.eq.${last.local_date},id.gt.${last.id})`,
          )
        const { data, error } = await query
          .setHeader('Authorization', token)
          .order('local_date')
          .order('id')
          .limit(200)
        if (error) throw error
        entries.push(...data)
        if (data.length < 200) break
      }
      return entries
    },
    async save(entry: {
      id: string
      revision: number
      point: string
      date: string
      cm: number
      timezone: string
    }) {
      const token = await authorization()
      const preset = Object.hasOwn(tapePresets, entry.point)
      const args = {
        p_id: entry.id,
        p_revision: entry.revision,
        p_date: entry.date,
        p_cm: entry.cm,
        p_preset: preset ? entry.point : null,
        p_point: preset ? null : entry.point,
        p_timezone: entry.timezone,
      }
      const { error } = await client
        .rpc(
          'health_os_v2_save_tape_entry',
          args as Database['public']['Functions']['health_os_v2_save_tape_entry']['Args'],
        )
        .setHeader('Authorization', token)
      if (error) throw error
    },
    async savePoint(label: string, id?: string) {
      const token = await authorization()
      const query = id
        ? client.from('body_tape_points').update({ label }).eq('id', id).eq('user_id', owner)
        : client.from('body_tape_points').insert({ label })
      const { data, error } = await query.select().setHeader('Authorization', token).single()
      if (error) throw error
      return data
    },
    async routine(day?: number) {
      const token = await authorization()
      if (day !== undefined) {
        const { data, error } = await client
          .rpc('health_os_v2_create_tape_routine', {
            p_month_day: day,
          })
          .setHeader('Authorization', token)
        if (error) throw error
        return data
      }
      const { data, error } = await client
        .from('body_tape_routines')
        .select('routine_id')
        .eq('user_id', owner)
        .setHeader('Authorization', token)
        .maybeSingle()
      if (error) throw error
      return data?.routine_id ?? null
    },
  }
}
