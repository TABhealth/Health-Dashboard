import { Temporal } from '@js-temporal/polyfill'
import type { Tables } from '../../lib/database.types'
import { nutrients, nutrientKeys, summarize } from './model'
import { valuesOf, type Item } from './snapshot'
export type Row = Tables<'nutrition_records'>
export type Goals = Tables<'nutrition_goals'>
export const categories = {
  breakfast: 'Frühstück',
  lunch: 'Mittagessen',
  dinner: 'Abendessen',
  snack: 'Snacks',
  drink: 'Getränke',
}
export const kinds = {
  meal: 'Mahlzeit',
  estimate: 'Geschätzte Mahlzeit',
  food: 'Lebensmittel',
  recipe: 'Rezept',
  template: 'Gespeicherte Mahlzeit',
}
export const labels = { ...nutrients, ml: 'Flüssigkeit' }
export const keys = [...nutrientKeys, 'ml'] as const
export type Metric = keyof typeof labels
export const unit = (k: Metric) => (k === 'ml' ? 'ml' : k === 'kcal' ? 'kcal' : 'g')
export const format = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 })
export function totals(items: Item[]) {
  const values = items.map(valuesOf)
  const drinks = items.filter((i) => i.unit === 'ml')
  return Object.fromEntries(
    keys.map((k) => [
      k,
      k === 'ml'
        ? {
            value: drinks.length ? drinks.reduce((sum, i) => sum + i.quantity, 0) : null,
            complete: !!drinks.length,
          }
        : summarize(values, k),
    ]),
  ) as Record<Metric, ReturnType<typeof summarize>>
}
export function statistics(
  days: { value: number | null; complete: boolean; goal?: number | null }[],
) {
  const complete = days.filter(
    (d): d is typeof d & { value: number } => d.complete && d.value !== null,
  )
  const withGoals = complete.filter((d) => d.goal != null && d.goal > 0)
  return {
    count: complete.length,
    average: complete.length ? complete.reduce((n, d) => n + d.value, 0) / complete.length : null,
    goalDays: withGoals.length,
    percent: withGoals.length
      ? (100 * withGoals.reduce((n, d) => n + d.value, 0)) /
        withGoals.reduce((n, d) => n + d.goal!, 0)
      : null,
  }
}

export type Span = 'day' | 'week' | 'month'
export function periodFor(date: string, span: Span, today: string, shift = 0) {
  const anchor = Temporal.PlainDate.from(date).add({
    days: span === 'day' ? shift : 0,
    weeks: span === 'week' ? shift : 0,
    months: span === 'month' ? shift : 0,
  })
  const start =
    span === 'month'
      ? anchor.with({ day: 1 })
      : span === 'week'
        ? anchor.subtract({ days: anchor.dayOfWeek - 1 })
        : anchor
  const last = start
    .add({ days: span === 'month' ? start.daysInMonth - 1 : span === 'week' ? 6 : 0 })
    .toString()
  return { start: start.toString(), end: start.toString() <= today && last > today ? today : last }
}
export function axis(maximum: number) {
  const raw = Math.max(maximum, 0.1) / 5
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 2.5, 5, 10].find((v) => v * magnitude >= raw) ?? 10) * magnitude
  const count = Math.max(1, Math.ceil(maximum / step))
  return Array.from({ length: count + 1 }, (_, i) => Number((i * step).toPrecision(10)))
}
export function energyBasis(kind: Row['kind'], items: Item[]) {
  const first = items[0]
  if (kind === 'food' && items.length === 1 && first.unit !== 'portion') {
    return { value: first.kcal, label: 'je 100 ' + first.unit }
  }
  return { value: totals(items).kcal.value, label: 'pro Portion' }
}

export function goalType(metric: Metric) {
  if (metric === 'sugar') return 'Obergrenze'
  if (metric === 'protein' || metric === 'fibre' || metric === 'ml') return 'Mindestziel'
  return 'Ziel'
}
export function goalState(metric: Metric, value: number | null, goal?: number | null) {
  if (goal == null || value == null) return
  if (goalType(metric) === 'Obergrenze' && value > goal) return 'Überschritten'
  if (goalType(metric) === 'Mindestziel' && value >= goal) return 'Erreicht'
}
