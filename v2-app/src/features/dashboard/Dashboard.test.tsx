import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { defaultLayout, upgradeLayout } from './preferences'
import { AmountRow, Spark } from './Elements'
import { ActivityPanel } from './Activity'
import type { Report } from '../apple-health/model'
describe('Dashboard', () => {
  it('retains the saved order and visibility of legacy layouts without writing over them', () => {
    const old = {
      ...defaultLayout,
      revision: 4,
      sections: defaultLayout.sections.filter((s) => s !== 'supplements').reverse(),
      hidden: ['routines', 'hrv'],
    }
    const next = upgradeLayout(old)
    expect(next.sections.filter((s) => s !== 'supplements')).toEqual(old.sections)
    expect(next.hidden).toEqual(['routines', 'hrv', 'supplements'])
    expect(next.revision).toBe(4)
    expect(upgradeLayout(next)).toBe(next)
    expect(old.hidden).toEqual(['routines', 'hrv'])
  })
  it('uses only measured values and configured goals', () => {
    const view = render(<AmountRow label="Protein" value={null} unit="g" goal={80} />)
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).toBeNull()
    view.rerender(<AmountRow label="Protein" value={20} unit="g" />)
    expect(screen.queryByRole('progressbar')).toBeNull()
    view.rerender(<AmountRow label="Protein" value={20} unit="g" goal={80} partial />)
    expect(screen.getByRole('progressbar', { name: 'Protein' })).toHaveValue(20)
    expect(screen.getByText('Unvollständig')).toBeVisible()
  })
  it('does not bridge gaps or draw a trend from two samples', () => {
    const view = render(<Spark values={[0, 1, null]} />)
    expect(view.container.querySelector('svg')).toBeNull()
    view.rerender(<Spark values={[0, 1, null, 3, 4]} />)
    expect(view.container.querySelector('path')?.getAttribute('d')?.match(/M/g)).toHaveLength(2)
  })
  it('keeps yesterday out of today’s rings and does not invent targets', () => {
    const today = '2026-12-20'
    const daily = {
      day: today,
      at: today + 'T10:00:00Z',
      kind: 'aggregate:day',
      unit: 'kcal',
      mean: 50,
      latest: 50,
      total: 50,
      source: 'Synthetic',
      metric: 'active_energy',
    }
    const report: Report = {
      bytes: 0,
      synced: null,
      daily: [
        daily,
        { ...daily, day: '2026-12-19', metric: 'apple_stand_hour', unit: 'h', total: 7 },
      ],
      segments: [],
      workouts: [],
    }
    const view = render(
      <MemoryRouter>
        <ActivityPanel today={today} apple={{ report, key: 'a', goals: null }} />
      </MemoryRouter>,
    )
    expect(screen.getByText('50 kcal')).toBeVisible()
    expect(screen.queryByText('7 h')).toBeNull()
    expect(view.container.querySelectorAll('circle')).toHaveLength(3)
  })
})
