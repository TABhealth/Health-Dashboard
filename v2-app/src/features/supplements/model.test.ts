import { describe, expect, it } from 'vitest'
import { doseLabel, daysBetween, indexPlan, summary, type Version } from './model'
import { labelRule } from '../routines/rules'
const version = (revision: number, day: number, active = true): Version => ({
  user_id: 'synthetic',
  created_at: '2026-03-26T00:00:00Z',
  revision,
  starts_on: '2026-03-' + day,
  supplement_id: 'one',
  name: 'Probe',
  form: 'Test',
  ingredients: [{ name: 'Probe A', unit: 'mg', dose: revision }],
  amount: 1,
  active,
})
describe('Supplementplan', () => {
  it('bewahrt Dosierungen und beendet den Plan am gewählten Kalendertag', () => {
    const day = indexPlan({
      versions: [version(2, 29), version(1, 27), version(3, 30, false)],
      events: [
        {
          version: 1,
          supplement_id: 'one',
          local_date: '2026-03-28',
          revision: 2,
          status: 'taken',
        },
      ],
    })
    expect(
      daysBetween('2026-03-28', '2026-03-30').map((d) => day(d)[0]?.plan.ingredients[0].dose),
    ).toEqual([1, 2, undefined])
    expect(summary(day('2026-03-28')).state).toBe('Vollständig')
    expect(summary(day('2026-03-29')).state).toBe('Ohne Eintrag')
    expect(summary(day('2026-03-30')).rate).toBe('–')
  })
  it('unterscheidet ausgelassen, offen und teilweise', () => {
    const plan = version(1, 27)
    const event = {
      version: 1,
      supplement_id: 'one',
      local_date: '2026-03-28',
      revision: 1,
      status: 'skipped',
    }
    expect(summary([{ plan, event }]).state).toBe('Ausgelassen')
    expect(
      summary([{ plan, event }, { plan }, { plan, event: { ...event, status: 'taken' } }]),
    ).toMatchObject({ rate: '33 %', open: 1, skipped: 1, taken: 1, state: 'Teilweise' })
  })
  it('beschreibt Regeln im Klartext', () => {
    expect(labelRule('weekdays', [1, 3, 5])).toBe('Jeden Montag, Mittwoch und Freitag')
    expect(labelRule('weekly_target', [], 3)).toBe('3 × pro Woche')
  })
})

it('zeigt Pulver als Portionen an und behält andere Darreichungsformen bei', () => {
  expect(doseLabel({ amount: 1, form: 'Pulver' })).toBe('1 Portion Pulver')
  expect(doseLabel({ amount: 1.5, form: 'pulver' })).toBe('1,5 Portionen Pulver')
  expect(doseLabel({ amount: 2, form: 'Kapseln' })).toBe('2 Kapseln')
})
