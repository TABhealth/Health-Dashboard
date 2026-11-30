import { Outlet } from 'react-router-dom'
import { AppHeader } from '../components/AppHeader'

export function RootLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <AppHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 bg-white px-4 py-5 text-center text-sm text-slate-600">
        Private Selbstbeobachtung und Reflexion – keine medizinische Beratung.
      </footer>
    </div>
  )
}
