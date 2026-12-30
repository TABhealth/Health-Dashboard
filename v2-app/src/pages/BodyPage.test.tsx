import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { vi } from 'vitest'
import { AuthContext, type AuthState } from '../features/auth/AuthContext'
import { BodyError } from '../features/body/service'
import { BodyPage } from './BodyPage'

const mock = vi.hoisted(() => ({ load: vi.fn(), saveMeasurement: vi.fn(), saveSettings: vi.fn() }))
vi.mock('../features/body/service', async (original) => ({
  ...(await original<typeof import('../features/body/service')>()),
  createBodyService: () => mock,
}))
vi.mock('../features/auth/useProfileTimezone', () => ({ useProfileTimezone: () => 'UTC' }))
const empty = { versions: [], current: [], settings: [] }
const record = {
  id: 'version-1',
  measurement_id: 'synthetic-1',
  revision: 1,
  measured_at: '2026-01-01T10:00:00Z',
  timezone: 'UTC',
  source: 'manual',
  notes: 'Synthetische Messung A',
  created_at: '2026-01-01T10:00:00Z',
  body_measurement_values: [
    { metric_code: 'weight', value: 81, unit: 'kg', value_kind: 'measured' },
  ],
}
const filled = { ...empty, versions: [record], current: [record] }
const client = {} as AuthState['client']
function tree(id = 'A') {
  return (
    <AuthContext.Provider value={{ client, session: { user: { id } } as Session, loading: false }}>
      <MemoryRouter>
        <BodyPage />
      </MemoryRouter>
    </AuthContext.Provider>
  )
}
beforeEach(() => {
  vi.resetAllMocks()
  mock.load.mockResolvedValue(empty)
  mock.saveMeasurement.mockResolvedValue('saved')
  mock.saveSettings.mockResolvedValue('saved')
})
it('zeigt Laden und anschließend eine echte leere Historie', async () => {
  let resolve!: (x: unknown) => void
  mock.load.mockReturnValue(new Promise((r) => (resolve = r)))
  render(tree())
  expect(screen.getByText('Körperdaten werden geladen …')).toBeInTheDocument()
  await act(async () => resolve(empty))
  expect(await screen.findByText(/Noch keine gültigen Messwerte/)).toBeInTheDocument()
  expect(screen.getAllByText('–').length).toBeGreaterThan(0)
})
it('zeigt Ladefehler und ermöglicht erneutes Laden', async () => {
  mock.load.mockRejectedValueOnce(Error('network'))
  render(tree())
  expect(await screen.findByRole('alert')).toHaveTextContent('konnten nicht geladen')
  fireEvent.click(screen.getByRole('button', { name: 'Erneut laden' }))
  expect(await screen.findByText(/Noch keine gültigen Messwerte/)).toBeInTheDocument()
})
async function openForm() {
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Messung erfassen' })).toBeEnabled(),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Messung erfassen' }))
}
it('speichert deutsche Dezimalwerte ohne erfundene optionale Werte und verhindert Doppelübermittlung', async () => {
  let resolve!: (x: string) => void
  mock.saveMeasurement.mockReturnValue(new Promise((r) => (resolve = r)))
  render(tree())
  await openForm()
  fireEvent.change(screen.getByLabelText('Körpergewicht (kg)'), { target: { value: '81,5' } })
  const form = screen.getByRole('form', { name: 'Messung erfassen' })
  fireEvent.submit(form)
  fireEvent.submit(form)
  expect(mock.saveMeasurement).toHaveBeenCalledTimes(1)
  expect(mock.saveMeasurement.mock.calls[0][0].p_values).toEqual([
    { metric_code: 'weight', value: 81.5, value_kind: 'measured' },
  ])
  expect(screen.getByRole('button', { name: 'Wird gespeichert …' })).toBeDisabled()
  await act(async () => resolve('saved'))
  expect(await screen.findByText('Gespeichert.')).toBeInTheDocument()
})
it('weist ungültige Eingaben vor dem Datenbankaufruf zurück', async () => {
  render(tree())
  await openForm()
  fireEvent.change(screen.getByLabelText('Körpergewicht (kg)'), { target: { value: '81,5' } })
  fireEvent.change(screen.getByLabelText('Körperwasseranteil (%)'), { target: { value: '101' } })
  fireEvent.click(screen.getByRole('button', { name: 'Messung speichern' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Körperwasseranteil')
  expect(mock.saveMeasurement).not.toHaveBeenCalled()
})
it('behält bei Speicherfehler den Entwurf und dieselbe Anfrage-ID für einen unveränderten Wiederholungsversuch', async () => {
  mock.saveMeasurement.mockRejectedValueOnce(new BodyError('network'))
  render(tree())
  await openForm()
  fireEvent.change(screen.getByLabelText('Körpergewicht (kg)'), { target: { value: '81' } })
  fireEvent.click(screen.getByRole('button', { name: 'Messung speichern' }))
  await screen.findByRole('alert')
  expect(screen.queryByText('Gespeichert.')).not.toBeInTheDocument()
  expect(screen.getByLabelText('Körpergewicht (kg)')).toHaveValue('81')
  fireEvent.click(screen.getByRole('button', { name: 'Messung speichern' }))
  await screen.findByText('Gespeichert.')
  expect(mock.saveMeasurement.mock.calls[0][0].p_client_request_id).toBe(
    mock.saveMeasurement.mock.calls[1][0].p_client_request_id,
  )
})
it('lädt aktuelle Messwerte, korrigiert mit Revision und bestätigt Löschungen', async () => {
  mock.load.mockResolvedValue(filled)
  render(tree())
  fireEvent.click(await screen.findByText('Weitere Messwerte'))
  await screen.findByText('Synthetische Messung A')
  expect(screen.getByText('Körpergewicht: 81 kg · Gemessen')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Korrigieren' }))
  expect(screen.getByLabelText('Körpergewicht (kg)')).toHaveValue('81')
  fireEvent.change(screen.getByLabelText('Körpergewicht (kg)'), { target: { value: '82' } })
  fireEvent.click(screen.getByRole('button', { name: 'Messung speichern' }))
  await screen.findByText('Gespeichert.')
  expect(mock.saveMeasurement.mock.calls[0][0].p_expected_revision).toBe(1)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  fireEvent.click(screen.getByRole('button', { name: 'Löschen' }))
  expect(mock.saveMeasurement).toHaveBeenCalledTimes(1)
  confirm.mockReturnValue(true)
  fireEvent.click(screen.getByRole('button', { name: 'Löschen' }))
  await waitFor(() => expect(mock.saveMeasurement).toHaveBeenCalledTimes(2))
  expect(mock.saveMeasurement.mock.calls[1][0].p_delete).toBe(true)
  confirm.mockRestore()
})
it('validiert und speichert individuell konfigurierbare Ziele und Körpergröße', async () => {
  render(tree())
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Körpergröße & Ziel' })).toBeEnabled(),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Körpergröße & Ziel' }))
  // 128.02 * 100 is not an exact integer in binary floating point.
  fireEvent.change(screen.getByLabelText('Körpergröße (cm)'), { target: { value: '128,02' } })
  fireEvent.change(screen.getByLabelText('Zielgewicht (kg)'), { target: { value: '90' } })
  fireEvent.click(screen.getByRole('button', { name: 'Körperdaten speichern' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Ausgangsgewicht')
  fireEvent.change(screen.getByLabelText('Ausgangsgewicht (kg)'), { target: { value: '81' } })
  fireEvent.click(screen.getByRole('button', { name: 'Körperdaten speichern' }))
  await screen.findByText('Gespeichert.')
  expect(mock.saveSettings.mock.calls[0][0]).toMatchObject({
    p_height_cm: 128.02,
    p_target_weight_kg: 90,
    p_baseline_weight_kg: 81,
    p_expected_revision: 0,
  })
})
it('lädt bei einem Revisionskonflikt den aktuellen Stand und zeigt keinen falschen Erfolg', async () => {
  mock.load.mockResolvedValueOnce(filled).mockResolvedValue(empty)
  mock.saveMeasurement.mockRejectedValue(new BodyError('40001'))
  render(tree())
  fireEvent.click(await screen.findByText('Weitere Messwerte'))
  await screen.findByText('Synthetische Messung A')
  fireEvent.click(screen.getByRole('button', { name: 'Korrigieren' }))
  fireEvent.click(screen.getByRole('button', { name: 'Messung speichern' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('anderen Gerät')
  expect(await screen.findByText(/Noch keine gültigen Messwerte/)).toBeInTheDocument()
  expect(screen.queryByText('Gespeichert.')).not.toBeInTheDocument()
})
it('verwirft fremde Entwürfe und verspätete Antworten beim Nutzerwechsel', async () => {
  let resolve!: (x: unknown) => void
  mock.load.mockReturnValueOnce(new Promise((r) => (resolve = r))).mockResolvedValue(empty)
  const view = render(tree())
  await waitFor(() => expect(mock.load).toHaveBeenCalledTimes(1))
  view.rerender(tree('B'))
  await screen.findByText(/Noch keine gültigen Messwerte/)
  await act(async () => resolve(filled))
  expect(screen.queryByText('Synthetische Messung A')).not.toBeInTheDocument()
  await openForm()
  fireEvent.change(screen.getByLabelText('Körpergewicht (kg)'), { target: { value: '81' } })
  view.rerender(tree('C'))
  await screen.findByText(/Noch keine gültigen Messwerte/)
  expect(screen.queryByLabelText('Körpergewicht (kg)')).not.toBeInTheDocument()
})

it('korrigiert ausschließlich die ausgewählte ältere Messung', async () => {
  const newer = {
    ...record,
    id: 'version-2',
    measurement_id: 'synthetic-2',
    measured_at: '2026-01-02T10:00:00Z',
    notes: 'Synthetische Messung B',
  }
  mock.load.mockResolvedValue({ ...filled, current: [newer, record], versions: [newer, record] })
  render(tree())
  fireEvent.click(await screen.findByText('Weitere Messwerte'))
  expect(screen.getByText(newer.notes)).toBeVisible()
  fireEvent.change(screen.getByRole('combobox', { name: 'Messung bearbeiten' }), {
    target: { value: record.measurement_id },
  })
  expect(screen.getByText(record.notes)).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Korrigieren' }))
  fireEvent.change(screen.getByLabelText('Körpergewicht (kg)'), { target: { value: '82' } })
  fireEvent.click(screen.getByRole('button', { name: 'Messung speichern' }))
  await screen.findByText('Gespeichert.')
  expect(mock.saveMeasurement.mock.calls[0][0]).toMatchObject({
    p_measurement_id: record.measurement_id,
    p_expected_revision: record.revision,
  })
})
