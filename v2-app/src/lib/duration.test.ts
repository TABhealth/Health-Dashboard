import { it, expect } from 'vitest'
import { duration } from './duration'
it('displays fractional minutes with carry and keeps missing sleep distinct', () => {
  expect(duration(472)).toBe('7 h 52 min')
  expect(duration(479.6)).toBe('8 h 0 min')
  expect(duration(null)).toBe('—')
  expect(duration(0)).toBe('0 h 0 min')
})
