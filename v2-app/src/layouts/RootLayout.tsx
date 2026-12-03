import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  CalendarDays,
  ChartNoAxesCombined,
  ChevronLeft,
  Home,
  Menu,
  Plus,
  X,
  CircleDot,
  HeartPulse,
  Scale,
  Dumbbell,
  Footprints,
  Moon,
  PersonStanding,
  Utensils,
  Pill,
  Brain,
  Target,
  Smile,
  Users,
  Stethoscope,
  Leaf,
  Eye,
  FlaskConical,
  BookOpen,
  FileText,
  Database,
  Settings,
  ListTodo,
  CalendarRange,
  ChartNoAxesCombined as ChartIcon,
} from 'lucide-react'
import { AppHeader } from '../components/AppHeader'
import { navigationGroups } from '../config/navigation'

const itemIcons: Record<string, typeof CircleDot> = {
  '/': Home,
  '/mein-tag': ListTodo,
  '/wochenplan': CalendarRange,
  '/ziele': Target,
  '/vitalwerte': HeartPulse,
  '/koerper': Scale,
  '/krafttraining': Dumbbell,
  '/aktivitaet': Footprints,
  '/schlaf': Moon,
  '/mobilitaet': PersonStanding,
  '/ernaehrung': Utensils,
  '/supplements': Pill,
  '/kognition': Brain,
  '/koordination': Target,
  '/wohlbefinden': Smile,
  '/soziales': Users,
  '/vorsorge': Stethoscope,
  '/umwelt': Leaf,
  '/koerperpflege': Eye,
  '/trends': ChartIcon,
  '/experimente': FlaskConical,
  '/journal': BookOpen,
  '/berichte': FileText,
  '/datenquellen': Database,
  '/einstellungen': Settings,
}

function Navigation({
  compact = false,
  onNavigate,
  onExpand,
}: {
  compact?: boolean
  onNavigate?: () => void
  onExpand?: () => void
}) {
  return (
    <nav aria-label="Modulnavigation" className="space-y-3">
      {navigationGroups.map(({ title, icon: Icon, items }) => (
        <details key={title} open={!compact} className="group">
          <summary
            title={title}
            aria-label={compact ? `${title} öffnen` : undefined}
            onClick={
              compact
                ? (event) => {
                    event.preventDefault()
                    onExpand?.()
                  }
                : undefined
            }
            className="flex min-h-10 cursor-pointer list-none items-center gap-3 rounded-lg px-3 text-xs font-semibold uppercase tracking-wider text-muted"
          >
            <Icon size={18} className="shrink-0" />
            {!compact && (
              <>
                {title}
                <span className="ml-auto group-open:rotate-90">›</span>
              </>
            )}
          </summary>
          {!compact && (
            <ul className="mt-1 space-y-0.5">
              {items.map(([label, path]) => {
                const ItemIcon = itemIcons[path] ?? CircleDot
                return (
                  <li key={path}>
                    <NavLink
                      end={path === '/'}
                      to={path}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        `flex items-center gap-2 rounded-lg px-3 py-2 pl-9 text-sm ${isActive ? 'bg-primary font-semibold text-on-primary' : 'text-muted hover:bg-surface hover:text-ink'}`
                      }
                    >
                      <ItemIcon size={14} aria-hidden="true" />
                      {label}
                    </NavLink>
                  </li>
                )
              })}
            </ul>
          )}
        </details>
      ))}
    </nav>
  )
}
export function RootLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [drawer, setDrawer] = useState<'navigation' | 'quick' | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const location = useLocation()
  useEffect(() => {
    if (drawer && !dialog.current?.open) dialog.current?.showModal()
    if (!drawer && dialog.current?.open) dialog.current.close()
  }, [drawer])
  return (
    <div className="min-h-screen bg-surface text-ink">
      <aside
        className={`fixed inset-y-0 left-0 z-10 hidden flex-col border-r border-line bg-card md:flex ${collapsed ? 'w-20' : 'w-64'}`}
      >
        <div className="flex h-18 items-center justify-between border-b border-line px-4">
          <span className="font-bold text-primary">{collapsed ? 'H' : 'HEALTH OS'} </span>
          <button
            aria-label={collapsed ? 'Sidebar ausklappen' : 'Sidebar einklappen'}
            onClick={() => setCollapsed(!collapsed)}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-surface"
          >
            <ChevronLeft size={18} className={collapsed ? 'rotate-180' : ''} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <Navigation compact={collapsed} onExpand={() => setCollapsed(false)} />
        </div>
        <p className="p-4 text-xs text-muted">
          {collapsed ? 'V2' : 'DEIN PERSÖNLICHER BEREICH · V2'}
        </p>
      </aside>
      <div className={collapsed ? 'md:ml-20' : 'md:ml-64'}>
        <AppHeader onQuickAdd={() => setDrawer('quick')} />
        <main className="mx-auto min-h-[calc(100vh-72px)] max-w-[1750px] px-4 py-7 pb-28 sm:px-7 lg:px-10">
          <Outlet />
        </main>
      </div>
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-card px-1 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {[
          { label: 'Start', path: '/', icon: Home },
          { label: 'Heute', path: '/mein-tag', icon: CalendarDays },
          { label: 'Eintragen', icon: Plus },
          { label: 'Trends', path: '/trends', icon: ChartNoAxesCombined },
          { label: 'Mehr', icon: Menu },
        ].map(({ label, path, icon: Icon }) =>
          path ? (
            <NavLink
              key={label}
              to={path}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs ${location.pathname === path ? 'font-semibold text-primary' : 'text-muted'}`}
            >
              <Icon size={20} />
              {label}
            </NavLink>
          ) : (
            <button
              key={label}
              onClick={() => setDrawer(label === 'Mehr' ? 'navigation' : 'quick')}
              className="flex min-h-16 flex-col items-center justify-center gap-1 text-xs text-muted"
            >
              <span
                className={label === 'Eintragen' ? 'rounded-xl bg-primary p-2 text-on-primary' : ''}
              >
                <Icon size={20} />
              </span>
              {label}
            </button>
          ),
        )}
      </nav>
      <dialog
        ref={dialog}
        onClose={() => setDrawer(null)}
        className="m-auto max-h-[85vh] w-[min(90vw,520px)] rounded-2xl border border-line bg-card p-0 text-ink backdrop:bg-black/50"
      >
        <div className="flex items-center justify-between border-b border-line p-4">
          <h2 className="text-lg font-semibold">
            {drawer === 'navigation' ? 'Alle Bereiche' : 'Schnelleingabe'}
          </h2>
          <button
            aria-label="Schließen"
            className="flex min-h-11 min-w-11 items-center justify-center"
            onClick={() => setDrawer(null)}
          >
            <X size={20} />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto p-4">
          {drawer === 'navigation' ? (
            <Navigation onNavigate={() => setDrawer(null)} />
          ) : (
            <NavLink
              to="/koerper?erfassen=1"
              onClick={() => setDrawer(null)}
              className="flex min-h-11 items-center gap-3 rounded-lg border border-line p-3 font-semibold"
            >
              <Scale size={20} />
              Körpergewicht erfassen
            </NavLink>
          )}
        </div>
      </dialog>
    </div>
  )
}
