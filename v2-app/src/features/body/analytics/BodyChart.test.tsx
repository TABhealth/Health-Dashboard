import { fireEvent, render, screen } from '@testing-library/react'
import { BodyChart, type ChartSeries } from './BodyChart'
import { dayNumber } from './prepare'

const series: ChartSeries[] = [
  {
    id: 'raw',
    label: 'Einzelmessungen',
    color: 'var(--primary)',
    dots: true,
    points: [
      {
        day: '2026-01-01',
        x: dayNumber('2026-01-01'),
        value: 80,
        source: 'manual',
        kind: 'measured',
      },
    ],
  },
]
const props = {
  series,
  period: { start: '2026-01-01', end: '2026-01-07' },
  unit: 'kg',
  title: 'Gewichtsverlauf',
}
it('zeigt echte Leer-, Lade- und Fehlerzustände', () => {
  const view = render(<BodyChart {...props} hasMeasurements={false} />)
  expect(screen.getByText(/Noch keine gültigen/)).toBeInTheDocument()
  view.rerender(<BodyChart {...props} state="loading" />)
  expect(screen.getByRole('status')).toHaveTextContent('geladen')
  view.rerender(<BodyChart {...props} state="error" />)
  expect(screen.getByRole('alert')).toHaveTextContent('nicht geladen')
})
it('schaltet tatsächliche Datenreihen und bietet einen per Tastatur erreichbaren Tooltip', () => {
  render(<BodyChart {...props} />)
  fireEvent.keyDown(screen.getByRole('img'), { key: 'Home' })
  expect(
    screen.getByText(/Einzelmessungen · 01.01.2026 · 80 kg · Manuell · Gemessen/),
  ).toBeInTheDocument()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Einzelmessungen' }))
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
  expect(screen.getByText(/Keine sichtbaren Datenreihen/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Einzelmessungen' }))
  expect(screen.getByRole('img')).toBeInTheDocument()
})
it('verbindet Lücken und Zielversionswechsel nicht durch eine Linie', () => {
  const points = [
    { day: '2026-01-01', x: dayNumber('2026-01-01'), value: 80, source: 'goal', segment: 'A' },
    { day: '2026-01-03', x: dayNumber('2026-01-03'), value: 81, source: 'goal', segment: 'A' },
    { day: '2026-01-04', x: dayNumber('2026-01-04'), value: 82, source: 'goal', segment: 'B' },
  ]
  const { container } = render(
    <BodyChart {...props} series={[{ ...series[0], dots: false, points }]} />,
  )
  expect(container.querySelector('path[data-series]')?.getAttribute('d')?.match(/M/g)).toHaveLength(
    3,
  )
})
it('zeichnet mehrere isolierte Werte als eigene Punkte statt unsichtbarer Move-Befehle', () => {
  const points = [
    ...series[0].points,
    { ...series[0].points[0], day: '2026-01-04', x: dayNumber('2026-01-04') },
  ]
  const { container } = render(
    <BodyChart {...props} series={[{ ...series[0], id: 'seven', dots: false, points }]} />,
  )
  expect(
    container.querySelector('[data-series-group="seven"]')?.querySelectorAll('circle'),
  ).toHaveLength(2)
})
it('erklärt nicht verfügbare Reihen und deaktiviert deren Schalter', () => {
  render(
    <BodyChart
      {...props}
      series={[
        ...series,
        {
          id: 'thirty',
          label: '30-Tage-Trend',
          color: 'var(--ink)',
          points: [],
          explanation: 'Mindestens 15 Messtage erforderlich.',
        },
      ]}
    />,
  )
  expect(screen.getByRole('checkbox', { name: '30-Tage-Trend' })).toBeDisabled()
  expect(screen.getByText(/Mindestens 15 Messtage erforderlich/)).toBeInTheDocument()
})
