import { Temporal } from '@js-temporal/polyfill'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import { AuthContext, type AuthState } from '../auth/AuthContext'
import { RoutineSummary } from './RoutineSummary'
vi.mock('./service', () => ({
  createRoutineService: () => ({
    catalog: async () => ({ ok: true, data: { timezone: 'UTC' } }),
    weekPlan: async () => ({
      ok: true,
      data: {
        progress: { completed: 4, open: 3, paused: 2 },
        activities: [],
        days: [
          {
            date: Temporal.Now.plainDateISO('UTC').toString(),
            progress: { completed: 2, open: 1, paused: 0 },
          },
          { date: '2026-12-01', progress: { completed: 2, open: 1, paused: 1 } },
        ],
        weeklyTargets: [
          { routineId: 'r', weekStart: '2026-11-30', target: 3, progress: { completed: 1 } },
        ],
      },
    }),
  }),
}))
it('zeigt tatsächliche Tages- und Wochenwerte aus dem Service', async () => {
  render(
    <AuthContext.Provider
      value={{
        client: {} as AuthState['client'],
        session: { user: { id: 'synthetic' } } as Session,
        loading: false,
      }}
    >
      <MemoryRouter>
        <RoutineSummary />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
  expect(await screen.findByText('4 erledigt · 3 offen · 2 ausgesetzt')).toBeInTheDocument()
  expect(screen.getByText('Flexibles Wochenziel: 1 von 3')).toBeInTheDocument()
  expect(screen.getByTitle(/2026-12-01/)).toBeInTheDocument()
})
