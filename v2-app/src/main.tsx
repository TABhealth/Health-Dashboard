import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { AppErrorBoundary } from './app/AppErrorBoundary'
import { router } from './app/router'
import './styles/global.css'
import { createLocalClient } from './lib/supabase'
import { AuthProvider } from './features/auth/AuthProvider'
import { ThemeProvider } from './features/theme/ThemeProvider'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Das Anwendungselement konnte nicht gefunden werden.')
}

let client: ReturnType<typeof createLocalClient> | null = null
let configError = ''
try {
  client = createLocalClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  )
} catch (error) {
  configError = error instanceof Error ? error.message : 'Konfiguration ungültig.'
}

createRoot(rootElement).render(
  <StrictMode>
    <AppErrorBoundary>
      <ThemeProvider>
        {client ? (
          <AuthProvider client={client}>
            <RouterProvider router={router} />
          </AuthProvider>
        ) : (
          <main className="mx-auto max-w-xl p-8">
            <h1 className="text-2xl font-bold">Konfiguration erforderlich</h1>
            <p role="alert" className="mt-4">
              {configError}
            </p>
            <p className="mt-4">
              Bitte die lokale .env-Datei gemäß README einrichten und den Entwicklungsserver neu
              starten.
            </p>
          </main>
        )}
      </ThemeProvider>
    </AppErrorBoundary>
  </StrictMode>,
)
