// Synthetic test data only. No account IDs, device credentials or real observations.
import type { WithingsGroup } from './withings.ts'
export function syntheticWithingsHistory(days = 90, end = '2026-12-02'): WithingsGroup[] {
  const last = Date.parse(end + 'T07:00:00Z') / 1000
  return Array.from({ length: days }, (_, i) => {
    const date = last - (days - i - 1) * 86400
    return {
      grpid: String(10000 + i),
      date,
      created: date + 5,
      modified: date + 10,
      category: 1,
      attrib: 0,
      model: 'Body Smart',
      deviceid: 'synthetic-scale',
      measures: [
        { type: 1, value: 80000 + i * 25 + Math.round(Math.sin(i) * 300), unit: -3 },
        { type: 6, value: 1800 + i, unit: -2 },
        { type: 77, value: 43000 + i * 10, unit: -3 },
      ],
    }
  })
}
