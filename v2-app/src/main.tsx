import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { AppErrorBoundary } from './app/AppErrorBoundary'
import { router } from './app/router'
import './styles/global.css'
import { createConfiguredClient } from './lib/supabase'
import { AuthProvider } from './features/auth/AuthProvider'
import { ThemeProvider } from './features/theme/ThemeProvider'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Das Anwendungselement konnte nicht gefunden werden.')
}

let client: ReturnType<typeof createConfiguredClient> | null = null
let configError = ''
try {
  client = createConfiguredClient({
    environment: import.meta.env.VITE_APP_ENV,
    url: import.meta.env.VITE_SUPABASE_URL,
    key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    projectRef: import.meta.env.VITE_SUPABASE_PROJECT_REF,
    appOrigin: import.meta.env.VITE_APP_ORIGIN,
    productionAck: import.meta.env.PROD ? import.meta.env.VITE_PRODUCTION_ACK : undefined,
    pageOrigin: window.location.origin,
    legacyCloudFlags: Boolean(
      import.meta.env.VITE_CLOUD_TEST_ACK || import.meta.env.VITE_CLOUD_TEST_LOCAL_UI,
    ),
  })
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
              Bitte die Umgebung gemäß README einrichten und den Entwicklungsserver neu starten.
            </p>
          </main>
        )}
      </ThemeProvider>
    </AppErrorBoundary>
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/strength-worker.js').catch(() => {
    // Online use remains available if browser storage is disabled.
  })
}
