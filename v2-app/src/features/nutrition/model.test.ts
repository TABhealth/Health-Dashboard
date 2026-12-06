import { expect, it } from 'vitest'
import { amounts, portion, summarize } from './model'

it('skaliert Getränke pro 100 ml und erhält unbekannte sowie echte Nullwerte', () => {
  const milk = portion(
    amounts((key) => (key === 'protein' ? 3.4 : key === 'fibre' ? 0 : null)),
    250,
  )
  expect(milk.protein).toBe(8.5)
  expect(milk.fibre).toBe(0)
  expect(milk.sugar).toBeNull()
})

it('unterscheidet leere Tage, Teilsummen und vollständig erfasste Nullwerte', () => {
  const unknown = amounts(() => null)
  const zero = amounts(() => 0)
  expect(summarize([], 'fat')).toEqual({ value: null, complete: false })
  expect(summarize([unknown, zero], 'fat')).toEqual({ value: 0, complete: false })
  expect(summarize([zero], 'fat')).toEqual({ value: 0, complete: true })
})
