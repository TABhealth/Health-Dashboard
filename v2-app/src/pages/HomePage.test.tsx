import { render, screen } from '@testing-library/react'
import { HomePage } from './HomePage'

describe('HomePage', () => {
  it('zeigt die sichere V2-Grundlage ohne Datenerfassung', () => {
    render(<HomePage />)

    expect(screen.getByRole('heading', { name: 'Health OS 2027' })).toBeInTheDocument()
    expect(
      screen.getByText(/noch keine Gesundheitsdaten erfasst oder gespeichert/i),
    ).toBeInTheDocument()
  })
})
