import { it, expect } from 'vitest'
import { amounts } from './model'
import {
  axis,
  periodFor,
  energyBasis,
  goalState,
  goalType,
  statistics,
  totals,
} from './presentation'
import type { Item } from './snapshot'
const item: Item = {
  ...amounts((k) => (k === 'kcal' ? 40 : null)),
  name: 'Synthetisch',
  unit: 'ml',
  quantity: 250,
  preparation: 'unspecified',
}
it('zählt Getränke und Gesamtportionen nur einmal und erfindet keine fehlenden Werte', () => {
  const result = totals([item, { ...item, quantity: 1, unit: 'portion', kcal: 520, sugar: 0 }])
  expect(result.ml.value).toBe(250)
  expect(result.kcal).toEqual({ value: 620, complete: true })
  expect(result.sugar).toEqual({ value: 0, complete: false })
  expect(result.protein.value).toBeNull()
  expect(totals([{ ...item, unit: 'g' }]).ml.value).toBeNull()
})
it('verwendet nur vollständige Tage und deren jeweiliges Ziel', () => {
  expect(
    statistics([
      { value: 120, complete: true, goal: 200 },
      { value: 80, complete: true, goal: 50 },
      { value: 0, complete: true, goal: null },
      { value: 55, complete: false, goal: 200 },
      { value: null, complete: false, goal: 20 },
    ]),
  ).toEqual({ count: 3, average: 200 / 3, goalDays: 2, percent: 80 })
  expect(statistics([])).toEqual({ count: 0, average: null, goalDays: 0, percent: null })
})

it('unterscheidet Obergrenze, Mindestziele und neutrale Ziele', () => {
  expect(goalState('sugar', 10, 10)).toBeUndefined()
  expect(goalState('sugar', 11, 10)).toBe('Überschritten')
  for (const k of ['protein', 'fibre', 'ml'] as const) {
    expect(goalState(k, 10, 10)).toBe('Erreicht')
    expect(goalState(k, null, 10)).toBeUndefined()
    expect(goalState(k, 10, null)).toBeUndefined()
  }
  for (const k of ['kcal', 'fat', 'carbs'] as const) {
    expect(goalType(k)).toBe('Ziel')
    expect(goalState(k, 11, 10)).toBeUndefined()
  }
})
it('vergleicht Kalendermonate und Wochen ohne zukünftige Tage', () => {
  expect(periodFor('2024-03-31', 'month', '2024-03-31', -1)).toEqual({
    start: '2024-02-01',
    end: '2024-02-29',
  })
  expect(periodFor('2024-02-27', 'week', '2024-02-29')).toEqual({
    start: '2024-02-26',
    end: '2024-02-29',
  })
  expect(axis(2200)).toEqual([0, 500, 1000, 1500, 2000, 2500])
})
it('trennt Bibliothekswerte pro 100 g oder ml von der gespeicherten Portion', () => {
  for (const unit of ['g', 'ml'] as const)
    expect(energyBasis('food', [{ ...item, unit }])).toEqual({ value: 40, label: 'je 100 ' + unit })
  expect(energyBasis('recipe', [item])).toEqual({ value: 100, label: 'pro Portion' })
})
