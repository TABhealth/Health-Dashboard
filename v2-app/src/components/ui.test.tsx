import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ProgressBar, Tabs } from './ui'
import { TrendChart } from './TrendChart'

describe('Dashboard-Bausteine', () => {
  it('zeigt leere, Lade- und Fehlerzustände', () => {
    const view = render(<TrendChart values={[]} />)
    expect(screen.getByText('Noch keine Daten vorhanden.')).toBeInTheDocument()
    view.rerender(<TrendChart values={[]} state="loading" />)
    expect(screen.getByRole('status')).toBeInTheDocument()
    view.rerender(<TrendChart values={[]} state="error" />)
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })
  it('zeigt Fortschritt und erlaubt Ansichtsauswahl', () => {
    const change = vi.fn()
    render(
      <>
        <ProgressBar label="Beispiel" value={2} max={5} />
        <Tabs
          value="a"
          onChange={change}
          items={[
            { id: 'a', label: 'Erste' },
            { id: 'b', label: 'Zweite' },
          ]}
        />
      </>,
    )
    expect(screen.getByRole('progressbar', { name: 'Beispiel' })).toHaveValue(2)
    fireEvent.click(screen.getByRole('tab', { name: 'Zweite' }))
    expect(change).toHaveBeenCalledWith('b')
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Erste' }), { key: 'ArrowRight' })
    expect(screen.getByRole('tab', { name: 'Zweite' })).toHaveFocus()
  })
})
