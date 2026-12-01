import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from './ThemeProvider'
import { useTheme } from './ThemeContext'

function Control() {
  const { preference, setPreference } = useTheme()
  return (
    <>
      <span>{preference}</span>
      <button onClick={() => setPreference('dark')}>Dunkel</button>
      <button onClick={() => setPreference('system')}>System</button>
    </>
  )
}
describe('Erscheinungsbild', () => {
  afterEach(() => {
    localStorage.removeItem('health-os-theme')
    vi.unstubAllGlobals()
  })
  it('speichert die Auswahl und folgt im Systemmodus dem Betriebssystem', () => {
    let change: (() => void) | undefined
    const media = {
      matches: false,
      addEventListener: (_: string, callback: () => void) => {
        change = callback
      },
      removeEventListener: () => {},
    }
    vi.stubGlobal('matchMedia', () => media)
    render(
      <ThemeProvider>
        <Control />
      </ThemeProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Dunkel' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('health-os-theme')).toBe('dark')
    fireEvent.click(screen.getByRole('button', { name: 'System' }))
    media.matches = true
    change?.()
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
