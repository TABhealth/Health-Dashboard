import { render, screen } from '@testing-library/react'
import { HomePage } from './HomePage'
import { vi } from 'vitest'

vi.mock('../features/auth/useProfileTimezone', () => ({ useProfileTimezone: () => 'UTC' }))

describe('HomePage', () => {
  it('zeigt die sichere V2-Grundlage ohne Datenerfassung', () => {
    render(<HomePage />)

    expect(screen.getByRole('heading', { name: /bei Health OS/ })).toBeInTheDocument()
    expect(screen.getByText(/Gesundheitsbereiche ohne Einträge/)).toBeInTheDocument()
  })
})
