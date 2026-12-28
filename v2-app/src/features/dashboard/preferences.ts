import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import type { Tables } from '../../lib/database.types'
export type Layout = Pick<
  Tables<'dashboard_layouts'>,
  'revision' | 'sections' | 'metrics' | 'hidden'
>
export const defaultLayout: Layout = {
  revision: 0,
  sections: [
    'metrics',
    'routines',
    'activity',
    'nutrition',
    'supplements',
    'body',
    'strength',
    'tracker',
    'sync',
  ],
  metrics: ['weight', 'sleep', 'resting-heart-rate', 'hrv', 'steps', 'energy', 'distance', 'vo2'],
  hidden: ['steps', 'energy', 'distance', 'vo2'],
}
export const titles: Record<string, string> = {
  metrics: 'Kennzahlen',
  routines: 'Heutige Routinen',
  supplements: 'Supplements',
  body: 'Gewichtsverlauf',
  activity: 'Aktivität',
  nutrition: 'Ernährung',
  strength: 'Wochenübersicht',
  tracker: 'Aktivitätstracker',
  sync: 'Synchronisation',
  weight: 'Gewicht',
  sleep: 'Schlaf',
  'resting-heart-rate': 'Ruhepuls',
  hrv: 'HRV',
  steps: 'Schritte',
  energy: 'Aktivitätsenergie',
  distance: 'Gehen & Laufen',
  vo2: 'VO₂max',
}
export function upgradeLayout(layout: Layout): Layout {
  if (!layout.sections.includes('tracker')) {
    const sections = [...layout.sections]
    sections.splice(sections.indexOf('sync'), 0, 'tracker')
    return upgradeLayout({ ...layout, sections })
  }
  if (layout.sections.includes('supplements')) return layout
  const sections = [...layout.sections]
  sections.splice(sections.indexOf('routines') + 1, 0, 'supplements')
  const hidden = layout.hidden.includes('routines')
    ? [...layout.hidden, 'supplements']
    : layout.hidden
  return { ...layout, sections, hidden }
}
export function useLayout(owner: string) {
  const { client } = useAuth()
  const [layout, set] = useState<Layout>()
  const [error, fail] = useState(false)
  const [revision, reload] = useState(0)
  useEffect(() => {
    let active = true,
      n = 0
    const load = async () => {
      const seq = ++n
      const { data, error } = await client
        .from('dashboard_layouts')
        .select('sections,metrics,hidden,revision')
        .eq('user_id', owner)
        .maybeSingle()
      if (active && seq === n) {
        fail(!!error)
        set(error ? undefined : upgradeLayout(data ?? defaultLayout))
      }
    }
    void load()
    window.addEventListener('focus', load)
    return () => {
      active = false
      window.removeEventListener('focus', load)
    }
  }, [client, owner, revision])
  return { layout, error, refresh: () => reload((n) => n + 1) }
}
