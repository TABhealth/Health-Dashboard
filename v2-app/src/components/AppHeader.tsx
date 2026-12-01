import { useState } from 'react'
import { LogOut, Plus, Settings, UserRound } from 'lucide-react'
import { useAuth } from '../features/auth/AuthContext'
import { useTheme, type ThemePreference } from '../features/theme/ThemeContext'
import { Link, useLocation } from 'react-router-dom'
import { useProfileTimezone } from '../features/auth/useProfileTimezone'
import { navigationGroups } from '../config/navigation'

export function AppHeader({ onQuickAdd }: { onQuickAdd?: () => void }) {
  const { client } = useAuth()
  const { preference, setPreference } = useTheme()
  const [error, setError] = useState('')
  const { pathname } = useLocation()
  const timezone = useProfileTimezone()
  const title =
    navigationGroups
      .map((group) => group.items.find(([, path]) => path === pathname)?.[0])
      .find(Boolean) ?? 'Health OS 2027'
  return (
    <header className="flex min-h-18 flex-wrap items-center justify-between gap-3 border-b border-line bg-card px-5 py-3 lg:px-8">
      <div>
        <p className="text-sm font-semibold text-ink">{title}</p>
        <p className="mt-1 text-sm text-muted">
          {new Intl.DateTimeFormat('de-DE', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            ...(timezone ? { timeZone: timezone } : {}),
          }).format(new Date())}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor="header-theme">
          Erscheinungsbild
        </label>
        <select
          id="header-theme"
          value={preference}
          onChange={(e) => setPreference(e.target.value as ThemePreference)}
          className="min-h-11 rounded-lg border border-line px-2 text-sm"
        >
          <option value="system">System</option>
          <option value="light">Hell</option>
          <option value="dark">Dunkel</option>
        </select>
        <button
          type="button"
          onClick={onQuickAdd}
          className="hidden min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary md:flex"
        >
          <Plus size={18} /> Schnelleingabe
        </button>
        <details className="relative">
          <summary
            aria-label="Benutzerkonto"
            className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-lg border border-line"
          >
            <UserRound size={19} />
          </summary>
          <div className="absolute right-0 z-30 mt-2 w-48 rounded-xl border border-line bg-card p-2 shadow-lg">
            <Link
              to="/einstellungen"
              onClick={(event) => event.currentTarget.closest('details')?.removeAttribute('open')}
              className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm hover:bg-surface"
            >
              <Settings size={17} /> Einstellungen
            </Link>
            <button
              type="button"
              className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left hover:bg-surface"
              onClick={() =>
                void client.auth
                  .signOut()
                  .then(({ error: signOutError }) => {
                    if (signOutError) setError('Abmeldung fehlgeschlagen.')
                  })
                  .catch(() => setError('Abmeldung fehlgeschlagen.'))
              }
            >
              <LogOut size={17} /> Abmelden
            </button>
            {error && (
              <p role="alert" className="p-2 text-sm">
                {error}
              </p>
            )}
          </div>
        </details>
      </div>
    </header>
  )
}
