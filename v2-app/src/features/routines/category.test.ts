import { expect, it } from 'vitest'
import { categoryAt, type Change } from './category'

it('erhält frühere Tage und berücksichtigt bereits geplante, aber keine später angelegten Fassungen', () => {
  const v = { category: 'Ernährung', effective_from: '2026-03-01' }
  const first: Change = {
    user_id: 'a',
    routine_id: 'r',
    category: 'Kognition & Lernen',
    revision: 1,
    created_at: '2026-03-28T23:15:00Z',
    effective_day: '2026-03-29',
    through_version: '2026-04-01',
  }
  const changes = [
    { ...first, category: 'Sonstiges', revision: 2, effective_day: '2026-03-30' },
    first,
  ]
  expect(categoryAt(v, '2026-03-28', changes)).toBe('Ernährung')
  expect(categoryAt(v, '2026-03-29', changes)).toBe('Kognition & Lernen')
  expect(categoryAt({ ...v, effective_from: '2026-04-01' }, '2026-04-01', changes)).toBe(
    'Sonstiges',
  )
  expect(categoryAt({ ...v, effective_from: '2026-04-02' }, '2026-04-02', changes)).toBe(
    'Ernährung',
  )
})
