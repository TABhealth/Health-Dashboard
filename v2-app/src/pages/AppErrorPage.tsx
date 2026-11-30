import { isRouteErrorResponse, useRouteError } from 'react-router-dom'

export function AppErrorPage() {
  const routeError = useRouteError()
  const title =
    isRouteErrorResponse(routeError) && routeError.status === 404
      ? 'Seite nicht gefunden'
      : 'Etwas ist schiefgelaufen'

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl items-center px-4 py-12 sm:px-6">
      <section
        aria-labelledby="error-title"
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <p className="text-sm font-semibold uppercase tracking-widest text-teal-700">
          Health OS 2027
        </p>
        <h1 id="error-title" className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
          {title}
        </h1>
        <p className="mt-3 leading-7 text-slate-700">
          Bitte kehre zur Startseite zurück. Es werden keine Fehlerdetails oder möglichen privaten
          Eingaben angezeigt.
        </p>
        <a
          className="mt-6 inline-flex rounded-md bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800 focus:outline-2 focus:outline-offset-2 focus:outline-teal-700"
          href="/"
        >
          Zur Startseite
        </a>
      </section>
    </main>
  )
}
