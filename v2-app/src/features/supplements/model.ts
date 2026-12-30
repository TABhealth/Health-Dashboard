import { Temporal } from '@js-temporal/polyfill'
import type { Tables } from '../../lib/database.types'
export type Ingredient = { name: string; dose: number; unit: string }
export type Version = Omit<Tables<'supplement_versions'>, 'ingredients'> & {
  ingredients: Ingredient[]
}
export type Intake = Pick<
  Tables<'supplement_intakes'>,
  'supplement_id' | 'local_date' | 'revision' | 'version' | 'status'
>
export type Snapshot = { versions: Version[]; events: Intake[] }
export type Entry = { plan: Version; event?: Intake }
export const fmt = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 9 })
export const stamp = (date: string) => date.split('-').reverse().join('.')
export function indexPlan(snapshot: Snapshot) {
  const events = new Map(snapshot.events.map((e) => [e.supplement_id + ':' + e.local_date, e]))
  const versions = [...snapshot.versions].sort((a, b) => a.revision - b.revision)
  return (day: string) => {
    const byId = new Map<string, Version>()
    for (const v of versions) if (v.starts_on <= day) byId.set(v.supplement_id, v)
    return [...byId.values()]
      .filter((v) => v.active)
      .map((plan) => ({ plan, event: events.get(plan.supplement_id + ':' + day) }))
  }
}
export function summary(items: Entry[]) {
  const taken = items.filter((x) => x.event?.status === 'taken').length
  const skipped = items.filter((x) => x.event?.status === 'skipped').length
  const open = items.length - taken - skipped
  return {
    taken,
    skipped,
    open,
    rate: items.length ? Math.round((taken * 100) / items.length) + ' %' : '–',
    state: !items.length
      ? 'Nicht vorgesehen'
      : taken === items.length
        ? 'Vollständig'
        : taken
          ? 'Teilweise'
          : open
            ? skipped
              ? 'Offen und ausgelassen'
              : 'Ohne Eintrag'
            : 'Ausgelassen',
  }
}
export function daysBetween(first: string, last: string) {
  const days: string[] = []
  if (!first || !last || last < first) return days
  for (let d = Temporal.PlainDate.from(first); d.toString() <= last; d = d.add({ days: 1 }))
    days.push(d.toString())
  return days
}

export function doseLabel(plan: Pick<Version, 'amount' | 'form'>) {
  const { amount, form } = plan
  return (
    fmt(amount) +
    ' ' +
    (/^pulver$/i.test(form.trim()) ? (amount === 1 ? 'Portion Pulver' : 'Portionen Pulver') : form)
  )
}
