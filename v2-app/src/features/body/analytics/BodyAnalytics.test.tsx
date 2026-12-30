import { fireEvent, render, screen, within } from '@testing-library/react'
import { BodyAnalytics } from './BodyAnalytics'
import { syntheticHistory } from './synthetic'

it('zeigt kompakte Analysen, Messwertwechsel und klar abgegrenzte Einheiten', () => {
  render(<BodyAnalytics snapshot={syntheticHistory()} timezone="UTC" now="2026-04-30T12:00:00Z" />)
  expect(screen.getByLabelText('Informationen: 7-Tage-Trend')).toBeInTheDocument()
  expect(screen.getByRole('img')).toHaveAccessibleName(/Körpergewicht.*kg/)
  fireEvent.change(screen.getByLabelText('Messwert im Diagramm'), {
    target: { value: 'body_fat_percent' },
  })
  expect(screen.getByRole('img')).toHaveAccessibleName(/Körperfettanteil.*%/)
  expect(screen.queryByRole('checkbox', { name: 'Zielgewicht' })).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Messwert im Diagramm'), { target: { value: 'bmi' } })
  expect(screen.getByRole('img')).toHaveAccessibleName(/BMI.*kg\/m²/)
})
it('zeigt Methoden erst auf Abruf, erhält Werte und erklärt fehlende Daten am Wert', () => {
  const view = render(
    <BodyAnalytics snapshot={syntheticHistory()} timezone="UTC" now="2026-04-30T12:00:00Z" />,
  )
  const explanation = screen.getByText(/Mittel der repräsentativen Tagesgewichte/)
  expect(explanation).not.toBeVisible()
  fireEvent.click(screen.getByLabelText('Informationen: 7-Tage-Trend'))
  expect(explanation).toBeVisible()
  fireEvent.keyDown(screen.getByLabelText('Informationen: 7-Tage-Trend'), { key: 'Escape' })
  expect(explanation).not.toBeVisible()
  expect(screen.getByLabelText('Informationen: 7-Tage-Trend')).toHaveFocus()
  expect(screen.getByRole('progressbar', { name: 'Rechnerischer Zielfortschritt' })).toBeVisible()
  view.rerender(
    <BodyAnalytics
      snapshot={{ versions: [], current: [], settings: [] }}
      timezone="UTC"
      now="2026-04-30T12:00:00Z"
    />,
  )
  expect(view.container.querySelectorAll('.body-strip > div > p:nth-child(2)')).toHaveLength(3)
  for (const value of view.container.querySelectorAll('.body-strip > div > p:nth-child(2)'))
    expect(value).toHaveTextContent('–')
  expect(screen.queryByText('Datenqualität und Messwertverfügbarkeit')).not.toBeInTheDocument()
})
it('validiert eigene Zeiträume und Messfenster ohne fehlerhafte Diagramme', () => {
  render(<BodyAnalytics snapshot={syntheticHistory()} timezone="UTC" now="2026-04-30T12:00:00Z" />)
  fireEvent.change(screen.getByLabelText('Zeitraum'), { target: { value: 'custom' } })
  fireEvent.change(screen.getByLabelText('Von'), { target: { value: '2026-05-01' } })
  expect(screen.getByRole('alert')).toHaveTextContent('gültigen Zeitraum')
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Von'), { target: { value: '2026-04-01' } })
  fireEvent.change(screen.getByLabelText('Messfenster von'), { target: { value: '12:00' } })
  expect(screen.getByRole('alert')).toHaveTextContent('Startzeit')
})
it('zeigt keine erfundenen Trends oder Prognosen bei fehlenden Daten', () => {
  render(
    <BodyAnalytics
      snapshot={{ versions: [], current: [], settings: [] }}
      timezone="UTC"
      now="2026-04-30T12:00:00Z"
    />,
  )
  expect(screen.getByText(/Noch keine gültigen Messwerte/)).toBeInTheDocument()
  expect(screen.getByTestId('forecast')).toHaveTextContent('Bitte zuerst')
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
})
it('trennt eine neue leere Kontohistorie von vorherigen Analysedaten', () => {
  const view = render(
    <BodyAnalytics snapshot={syntheticHistory()} timezone="UTC" now="2026-04-30T12:00:00Z" />,
  )
  expect(screen.getByRole('heading', { name: 'Monatsvergleich' })).toBeVisible()
  expect(screen.getByRole('img')).toBeInTheDocument()
  view.rerender(
    <BodyAnalytics
      snapshot={{ versions: [], current: [], settings: [] }}
      timezone="UTC"
      now="2026-04-30T12:00:00Z"
    />,
  )
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
  const section = screen.getByRole('region', { name: 'Körperanalysen' })
  expect(within(section).getByText('Kein Ziel eingerichtet')).toBeInTheDocument()
})
it('zeigt einen gültigen Lookback-Trend auch ohne Einzelmessung im sichtbaren Einzeltag', () => {
  render(
    <BodyAnalytics
      snapshot={syntheticHistory('2026-01-01', 6)}
      timezone="UTC"
      now="2026-01-06T12:00:00Z"
    />,
  )
  fireEvent.change(screen.getByLabelText('Zeitraum'), { target: { value: 'custom' } })
  expect(screen.getByRole('img')).toBeInTheDocument()
  expect(screen.queryByText(/Noch keine gültigen Messwerte/)).not.toBeInTheDocument()
})

it('skaliert nur nach sichtbaren Reihen und lässt beide Ziellinien getrennt einschalten', () => {
  const data = syntheticHistory()
  data.settings[0].target_weight_kg = 115
  const view = render(<BodyAnalytics snapshot={data} timezone="UTC" now="2026-04-30T12:00:00Z" />)
  fireEvent.click(screen.getByText('Diagrammeinstellungen'))
  const scale = () => view.container.querySelector('svg[role=img] g line + text')?.textContent
  const initial = scale()
  for (const name of ['Zielgewicht', 'Zielpfad']) {
    const toggle = screen.getByRole('checkbox', { name })
    expect(toggle).not.toBeChecked()
    fireEvent.click(toggle)
    expect(toggle).toBeChecked()
    expect(scale()).not.toBe(initial)
    fireEvent.click(toggle)
    expect(scale()).toBe(initial)
  }
})
it('zeigt keine langfristige Rate als fehlenden 7-Tage-Trend', () => {
  const { container } = render(
    <BodyAnalytics snapshot={syntheticHistory()} timezone="UTC" now="2026-05-09T12:00:00Z" />,
  )
  expect(
    container.querySelector('.body-strip > div:nth-child(2) > p:only-of-type'),
  ).toHaveTextContent(/^–$/)
  expect(screen.getByText('Pro Woche')).toBeVisible()
})
