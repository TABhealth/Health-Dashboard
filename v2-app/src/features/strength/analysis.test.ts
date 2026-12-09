import { describe, it, expect } from 'vitest'
import { strengthTrend } from './analysis'
describe('Vergleich dreier geeigneter Einheiten', () => {
  it('benötigt drei vollständige Schätzungen', () => {
    expect(strengthTrend([50, null, 52])).toBeNull()
    expect(strengthTrend([50, 51])).toBeNull()
  })
  it('trennt eine Schwankung von einem stabilen Verlauf', () => {
    expect(strengthTrend([50, 58, 50])?.status).toBe('Schwankender Verlauf')
    expect(strengthTrend([50, 50.5, 50])?.status).toBe('Stabiler Verlauf')
  })
  it('erkennt gleichgerichtete Veränderungen', () => {
    expect(strengthTrend([50, 52, 54])?.status).toBe('Kraftzuwachs')
    expect(strengthTrend([55, 52, 50])?.status).toBe('Rückgang')
  })
})
