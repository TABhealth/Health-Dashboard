import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { vi } from 'vitest'
import { AuthContext, type AuthState } from '../auth/AuthContext'
import { BodyDashboardProvider } from './BodyDashboardContext'
import { BodyDashboardChart } from './BodyDashboardChart'
import { BodyWeightCard } from './BodyWeightCard'
import { BodyAnalytics } from './analytics/BodyAnalytics'
import { syntheticHistory } from './analytics/synthetic'
import { analyzeBody } from './analytics/analyze'
import { defaultWindow } from './analytics/prepare'
import { formatNumber } from './model'
const mock = vi.hoisted(() => ({ load: vi.fn(), profile: vi.fn() }))
vi.mock('./service', () => ({
  createBodyService: (_client: unknown, id: string) => ({ load: () => mock.load(id) }),
}))
const snapshot = syntheticHistory(),
  empty = { versions: [], current: [], settings: [] }
const client = {
  from: () => ({ select: () => ({ eq: () => ({ single: () => mock.profile() }) }) }),
} as unknown as AuthState['client']
function tree(id = 'A') {
  return (
    <AuthContext.Provider value={{ client, session: { user: { id } } as Session, loading: false }}>
      <MemoryRouter>
        <BodyDashboardProvider>
          <BodyWeightCard />
          <BodyDashboardChart />
        </BodyDashboardProvider>
      </MemoryRouter>
    </AuthContext.Provider>
  )
}
beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-04-30T12:00:00Z'))
  mock.load.mockResolvedValue(snapshot)
  mock.profile.mockResolvedValue({ data: { timezone: 'UTC' }, error: null })
})
afterEach(() => vi.useRealTimers())
it('trennt den heutigen Messwert vom Trend des Körpermoduls bei nur einem Dashboard-Abruf', async () => {
  render(
    <>
      {tree()}
      <BodyAnalytics snapshot={snapshot} timezone="UTC" now="2026-04-30T12:00:00Z" />
    </>,
  )
  const expected = analyzeBody(snapshot, 'UTC', defaultWindow, {
    start: '2026-04-01',
    end: '2026-04-30',
  })
  const card = screen.getByRole('article', { name: 'Gewicht im Hauptdashboard' })
  expect(await within(card).findByText(formatNumber(expected.latest!.value) + ' kg')).toBeVisible()
  expect(
    within(screen.getByRole('region', { name: 'Körperanalysen' })).getAllByText(
      `${formatNumber(expected.endSeven.value!)} kg`,
    )[0],
  ).toBeInTheDocument()
  expect(
    within(
      screen.getByRole('article', { name: 'Gewichtsentwicklung im Hauptdashboard' }),
    ).getByRole('img'),
  ).toBeInTheDocument()
  expect(card.querySelector('.dash-detail,svg.dash-spark')).toBeNull()
  expect(card).not.toHaveTextContent(/Trend|Vorwoche/)
  expect(mock.load).toHaveBeenCalledTimes(1)
})
it('lädt nach Korrektur und Löschung beide Anzeigen neu statt alte Daten als aktuell zu zeigen', async () => {
  const corrected = structuredClone(snapshot)
  for (const record of [...corrected.current, ...corrected.versions]) {
    const v = record.body_measurement_values.find((v) => v.metric_code === 'weight')!
    v.value = 90
  }
  mock.load
    .mockResolvedValueOnce(snapshot)
    .mockResolvedValueOnce(corrected)
    .mockResolvedValue(empty)
  render(tree())
  const card = screen.getByRole('article', { name: 'Gewicht im Hauptdashboard' })
  await within(card).findByText(/kg$/)
  act(() => window.dispatchEvent(new Event('health-os-body-changed')))
  expect(await within(card).findByText('90 kg')).toBeInTheDocument()
  act(() => window.dispatchEvent(new Event('focus')))
  await screen.findByText('Noch keine gültigen Messwerte in diesem Zeitraum vorhanden.')
  expect(within(card).getByText('—')).toBeVisible()
  expect(card).toHaveTextContent(/^Gewicht—$/)
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
})
it('zeigt Fehler und Wiederholung ohne fälschlichen Leerzustand', async () => {
  mock.load.mockRejectedValueOnce(Error('network'))
  render(tree())
  expect(await screen.findByRole('alert')).toHaveTextContent('nicht geladen')
  fireEvent.click(screen.getByRole('button', { name: 'Erneut laden' }))
  await screen.findByRole('img')
})
it('liest die gespeicherte Zeitzone bei Aktualisierung erneut und behandelt Profilfehler', async () => {
  mock.profile.mockResolvedValueOnce({ data: null, error: Error('network') })
  render(tree())
  expect(await screen.findByRole('alert')).toHaveTextContent('nicht geladen')
  act(() => window.dispatchEvent(new Event('focus')))
  await screen.findByRole('img')
  expect(mock.profile).toHaveBeenCalledTimes(2)
})
it('verwirft verspätete Daten des vorherigen Kontos', async () => {
  let resolve!: (x: unknown) => void
  mock.load.mockReturnValueOnce(new Promise((r) => (resolve = r))).mockResolvedValue(empty)
  const view = render(tree())
  await waitFor(() => expect(mock.load).toHaveBeenCalledWith('A'))
  view.rerender(tree('B'))
  await screen.findByText('Noch keine gültigen Messwerte in diesem Zeitraum vorhanden.')
  await act(async () => resolve(snapshot))
  expect(screen.getByRole('article', { name: 'Gewicht im Hauptdashboard' })).toHaveTextContent(
    /^Gewicht—$/,
  )
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
})
it('verwendet nach Fokuswechsel die erneut geladene Nutzerzeitzone für die Kalendergrenzen', async () => {
  mock.profile
    .mockResolvedValueOnce({ data: { timezone: 'UTC' }, error: null })
    .mockResolvedValue({ data: { timezone: 'Pacific/Kiritimati' }, error: null })
  render(tree())
  expect(await screen.findByText('30.04.2026')).toBeInTheDocument()
  act(() => window.dispatchEvent(new Event('focus')))
  expect(await screen.findByText('01.05.2026')).toBeInTheDocument()
})
it('zeigt bei zu wenig Messtagen die Messpunkte statt eines erfundenen Trends', async () => {
  mock.load.mockResolvedValue(syntheticHistory('2026-04-29', 2))
  render(tree())
  await screen.findByRole('img')
  expect(screen.queryByText(/Trend/)).not.toBeInTheDocument()
  expect(screen.getByRole('img')).toBeInTheDocument()
})

it('zeigt alle gemessenen Werte der letzten sieben Tage und unterbricht Linien bei Lücken', async () => {
  const data = syntheticHistory('2026-04-21', 10)
  mock.load.mockResolvedValue(data)
  render(tree())
  const svg = await screen.findByRole('img')
  expect(svg.querySelectorAll('path[data-series]')).toHaveLength(1)
  expect(svg.querySelectorAll('circle')).toHaveLength(5)
  expect(svg.querySelector('path[data-series=raw]')?.getAttribute('d')?.match(/M/g)).toHaveLength(2)
  expect(screen.getByText('24.04.2026')).toBeVisible()
})
it('verwendet den letzten Messwert von heute, nie Schätzungen oder Vortageswerte', async () => {
  const sample = syntheticHistory('2026-04-29', 2)
  sample.current[0].body_measurement_values[0].value_kind = 'estimated'
  const data = syntheticHistory('2026-04-30', 1)
  mock.load.mockResolvedValueOnce(data).mockResolvedValueOnce(sample)
  render(tree())
  const card = screen.getByRole('article', { name: 'Gewicht im Hauptdashboard' })
  expect(await within(card).findByText('80,8 kg')).toBeVisible()
  act(() => window.dispatchEvent(new Event('focus')))
  await waitFor(() => expect(mock.load).toHaveBeenCalledTimes(2))
  await screen.findByRole('img')
  expect(card).toHaveTextContent(/^Gewicht—$/)
})

it('wechselt zur lokalen Mitternacht ohne ältere Messungen fortzuschreiben', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  vi.setSystemTime(new Date('2026-04-30T21:59:59Z'))
  mock.profile.mockResolvedValue({ data: { timezone: 'Europe/Berlin' }, error: null })
  render(tree())
  await act(() => vi.advanceTimersByTimeAsync(1))
  const card = screen.getByRole('article', { name: 'Gewicht im Hauptdashboard' })
  expect(card).toHaveTextContent(/kg/)
  await act(() => vi.advanceTimersByTimeAsync(1000))
  expect(card).toHaveTextContent(/^Gewicht—$/)
  expect(screen.getByText('01.05.2026')).toBeVisible()
})
