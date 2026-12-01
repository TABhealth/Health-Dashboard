import { NavLink } from 'react-router-dom'
import { navigationItems } from '../config/navigation'
import { useAuth } from '../features/auth/AuthContext'

export function AppHeader() {
  const { client } = useAuth()
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <NavLink className="text-lg font-bold tracking-tight text-slate-900" to="/">
          Health OS 2027
        </NavLink>
        <nav aria-label="Hauptnavigation">
          <ul className="flex flex-wrap gap-2">
            {navigationItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  className={({ isActive }) =>
                    `rounded-md px-3 py-2 text-sm font-medium transition focus:outline-2 focus:outline-offset-2 focus:outline-teal-700 ${
                      isActive
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                    }`
                  }
                  to={item.to}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <button
          type="button"
          className="rounded-md px-3 py-2 text-sm text-teal-800 underline"
          onClick={() => void client.auth.signOut()}
        >
          Abmelden
        </button>
      </div>
    </header>
  )
}
