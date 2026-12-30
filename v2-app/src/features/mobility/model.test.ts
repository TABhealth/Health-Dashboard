import { it, expect } from 'vitest'
import { latest, mobilityPlan, totals, type Data, type Session } from './model'
const start = '2026-03-29'
const end = '2026-03-30'
const plan = {
  id: 'a',
  revision: 1,
  starts_on: start,
  weekdays: [7, 1],
  name: 'Test',
  steps: [{ exercise: 'cat', seconds: 30, reps: 2 }],
}
const first: Session = {
  id: 'one',
  revision: 1,
  program_id: 'a',
  program_revision: 1,
  seconds: 30,
  local_date: start,
  skipped: [],
}
const data: Data = {
  exercises: [],
  programs: [{ ...plan, revision: 2, starts_on: end, weekdays: [] }, plan],
  sessions: [first, { ...first, id: 'two' }],
}
it('zählt Einheiten einzeln und den geplanten Tag genau einmal, auch beim Zeitwechsel', () => {
  expect(totals(data, start, end)).toEqual({
    count: 2,
    seconds: 60,
    done: 1,
    planned: 1,
    rate: 100,
  })
  expect(latest(data.programs, end)[0].revision).toBe(2)
  expect(totals(data, end, end).rate).toBeNull()
})
it('öffnet bei Löschung nur nach der letzten Einheit und trennt Programme', () => {
  const programs = [plan, { ...plan, id: 'b' }]
  expect(mobilityPlan({ programs, sessions: [first] }, start, start).map((x) => x.status)).toEqual([
    'completed',
    'planned',
  ])
  expect(totals({ ...data, sessions: [] }, start, end).rate).toBe(0)
  expect(totals({ ...data, sessions: [{ ...first, local_date: end }] }, start, end).rate).toBe(0)
})

it('zählt nur vorgesehene Programme für den Tagesfortschritt, aber alle Einheiten für den Umfang', () => {
  const programs = [plan, { ...plan, id: 'b' }, { ...plan, id: 'c', weekdays: [] }]
  const sessions = [...data.sessions, { ...first, id: 'free', program_id: 'c' }]
  expect(totals({ ...data, programs, sessions }, start, start)).toMatchObject({
    planned: 2,
    done: 1,
    count: 3,
    rate: 50,
  })
  expect(
    totals(
      { ...data, programs, sessions: [...sessions, { ...first, id: 'other', program_id: 'b' }] },
      start,
      start,
    ).rate,
  ).toBe(100)
})
