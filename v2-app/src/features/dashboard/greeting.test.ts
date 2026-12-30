import { expect, it } from 'vitest'
import { dashboardGreeting } from './greeting'

it('wechselt zur lokalen Tageszeit und bleibt innerhalb des Abschnitts stabil', () => {
  const at = (time: string, zone = 'Europe/Berlin') =>
    dashboardGreeting(zone, Date.parse('2026-03-29T' + time + 'Z'))
  expect(at('05:00')).toBe(at('08:59'))
  expect(at('09:00')).not.toBe(at('08:59'))
  expect(at('09:00')).toBe(at('15:59'))
  expect(at('16:00')).not.toBe(at('15:59'))
  expect(at('16:00')).toBe(at('21:59'))
  expect(at('09:00', 'UTC')).toBe(at('08:59'))
  expect(at('16:00', 'UTC')).toBe(at('15:59'))
})
it('rotiert morgens am lokalen Datumswechsel über vier Texte', () => {
  const start = Date.parse('2026-12-31T23:15Z')
  const sequence = Array.from({ length: 5 }, (_, i) =>
    dashboardGreeting('Europe/Berlin', start + i * 86400000),
  )
  expect(new Set(sequence.slice(0, 4)).size).toBe(4)
  expect(sequence[0]).toBe(sequence[4])
})
