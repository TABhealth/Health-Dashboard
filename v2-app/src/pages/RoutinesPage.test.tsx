import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { it, expect, vi, beforeEach } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import { AuthContext, type AuthState } from '../features/auth/AuthContext'
import { DayNavigation } from '../features/routines/Day'
import { RoutinesPage } from './RoutinesPage'
const mock = vi.hoisted(() => ({
  catalog: vi.fn(),
  dayPlan: vi.fn(),
  listExceptions: vi.fn(),
  createPauses: vi.fn(),
  changeStatus: vi.fn(),
}))
vi.mock('../features/routines/service', () => ({ createRoutineService: () => mock }))
const ok = (data: unknown) => ({ ok: true, data })
const catalog = {
  timezone: 'UTC',
  weekStartsOn: 1,
  routines: [
    {
      id: 'r1',
      is_active: true,
      routine_versions: [
        {
          title: 'Routine A',
          category: 'Test',
          recurrence_kind: 'daily',
          effective_from: '2020-01-01',
        },
      ],
    },
    {
      id: 'r2',
      is_active: true,
      routine_versions: [
        {
          title: 'Routine B',
          category: 'Test',
          recurrence_kind: 'daily',
          effective_from: '2020-01-01',
        },
      ],
    },
  ],
}
const plan = {
  timezone: 'UTC',
  weekStartsOn: 1,
  days: [],
  activities: [],
  weeklyTargets: [],
  progress: { completed: 0, open: 0, skipped: 0, paused: 0, ratio: null },
}
beforeEach(() => {
  vi.resetAllMocks()
  mock.catalog.mockResolvedValue(ok(catalog))
  mock.dayPlan.mockResolvedValue(ok(plan))
  mock.listExceptions.mockResolvedValue(ok([]))
  mock.createPauses.mockResolvedValue(ok(2))
})
const client = {} as AuthState['client']
function tree(id: string, mode: 'manage' | 'day' = 'manage') {
  return (
    <AuthContext.Provider value={{ client, session: { user: { id } } as Session, loading: false }}>
      <MemoryRouter>
        <RoutinesPage mode={mode} />
      </MemoryRouter>
    </AuthContext.Provider>
  )
}
it('speichert ausgewählte Pausen gemeinsam und meldet fehlgeschlagene Speicherung', async () => {
  render(tree('a'))
  await screen.findByRole('heading', { name: 'Routine A' })
  fireEvent.click(screen.getByText('Pausen verwalten'))
  fireEvent.click(screen.getByText('Alle aktiven auswählen'))
  expect(screen.getByText(/Ausgewählt: Routine A, Routine B/)).toBeInTheDocument()
  const form = screen.getByRole('button', { name: 'Pause anlegen' }).closest('form')!
  fireEvent.change(form.querySelector('[name="from"]')!, { target: { value: '2099-01-01' } })
  fireEvent.change(form.querySelector('[name="to"]')!, { target: { value: '2099-01-02' } })
  mock.createPauses.mockResolvedValue({
    ok: false,
    error: { code: 'conflict', message: 'Bitte neu laden.' },
  })
  fireEvent.submit(form)
  await screen.findByText(/Bitte neu laden/)
  expect(mock.createPauses).toHaveBeenCalledWith(
    ['r1', 'r2'],
    '2099-01-01',
    '2099-01-02',
    'illness',
  )
  expect(screen.queryByText('Gespeichert.')).not.toBeInTheDocument()
  expect(mock.catalog.mock.calls.length).toBeGreaterThan(1)
})
it('zeigt Laden und einen leeren Tagesplan', async () => {
  render(tree('a', 'day'))
  expect(screen.getByText('Wird geladen …')).toBeInTheDocument()
  await screen.findByText(/Keine Aktivitäten für diesen Zeitraum/)
  expect(screen.getByText('Keine bewertbaren Verpflichtungen')).toBeInTheDocument()
})
it('ignoriert verspätete Antworten des vorherigen Kontos', async () => {
  let resolve!: (v: unknown) => void
  mock.catalog.mockImplementationOnce(
    () =>
      new Promise((r) => {
        resolve = r
      }),
  )
  const view = render(tree('a'))
  await waitFor(() => expect(mock.catalog).toHaveBeenCalled())
  mock.catalog.mockResolvedValue(ok({ ...catalog, routines: [] }))
  view.rerender(tree('b'))
  await screen.findByRole('button', { name: 'Neue Routine' })
  await act(async () => resolve(ok(catalog)))
  expect(screen.queryByText('Routine A')).not.toBeInTheDocument()
})

it('trennt geplante Einnahmen von Routinen und schützt zukünftige und automatische Einträge', async () => {
  const date = '2099-03-01'
  mock.dayPlan.mockImplementation(async (day: string) =>
    ok({
      ...plan,
      activities: [
        {
          id: 'm',
          title: 'Testprogramm',
          category: 'Mobilität',
          automatic: 'mobility',
          status: 'planned',
          modulePath: '/mobilitaet',
        },
        { id: 's', title: 'Supplements', automatic: 'supplements', status: 'planned' },
      ],
      supplementDays: new Map([
        [day, [{ plan: { name: 'Testpräparat', amount: 2, form: 'Kapseln', supplement_id: 's' } }]],
      ]),
    }),
  )
  render(tree('a', 'day'))
  const picker = await screen.findByLabelText('Datum')
  fireEvent.change(picker, { target: { value: date } })
  await screen.findByText('2 Kapseln')
  expect(screen.getAllByRole('heading', { name: 'Supplements' })).toHaveLength(1)
  expect(
    screen.queryByRole('checkbox', { name: 'Testpräparat eingenommen' }),
  ).not.toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: 'Testprogramm' })).toBeDisabled()
  expect(screen.getByRole('link', { name: 'Testprogramm öffnen' })).toHaveAttribute(
    'href',
    '/mobilitaet',
  )
  fireEvent.click(screen.getByLabelText('Automatische Bestätigung erklären'))
  expect(screen.getByText(/zugeordnetes Training/)).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Heute' }))
  expect(await screen.findByRole('checkbox', { name: 'Testpräparat eingenommen' })).toBeEnabled()
})

it('zeigt Kalenderjahr und Montag bis Sonntag einer ISO-Woche über den Jahreswechsel', () => {
  const select = vi.fn()
  render(<DayNavigation week date="2027-01-01" today="2027-01-01" busy={false} select={select} />)
  expect(screen.getByText('KW 53 · 2026')).toBeInTheDocument()
  expect(screen.getByText('28.12. – 03.01.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Vorherige Woche' }))
  expect(select).toHaveBeenLastCalledWith('2026-12-25')
  fireEvent.click(screen.getByRole('button', { name: 'Nächste Woche' }))
  expect(select).toHaveBeenLastCalledWith('2027-01-08')
})

it('gruppiert automatische Routinen, filtert gemeinsam und behält die Gesamtzahlen', async () => {
  mock.dayPlan.mockResolvedValue(
    ok({ ...plan, mobilityScheduled: true, supplementDays: new Map([['2027-01-01', []]]) }),
  )
  render(tree('a'))
  await screen.findByRole('heading', { name: 'Automatische Routinen' })
  expect(screen.getByRole('link', { name: 'Supplements' })).toHaveAttribute('href', '/supplements')
  expect(screen.getByRole('link', { name: 'Mobilität & Haltung' })).toHaveAttribute(
    'href',
    '/mobilitaet',
  )
  expect(screen.getAllByRole('heading', { name: 'Test' })).toHaveLength(1)
  fireEvent.change(screen.getByLabelText('Kategorie'), { target: { value: 'Supplements' } })
  expect(screen.queryByRole('heading', { name: 'Routine A' })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Mobilität & Haltung' })).not.toBeInTheDocument()
  expect(screen.getByText('4')).toBeVisible()
  fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'archived' } })
  expect(screen.getByText('Keine passenden Routinen')).toBeVisible()
  expect(screen.queryByRole('heading', { name: 'Automatische Routinen' })).not.toBeInTheDocument()
})
