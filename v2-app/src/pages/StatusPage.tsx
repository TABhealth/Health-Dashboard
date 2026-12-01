export function StatusPage() {
  return (
    <section aria-labelledby="status-title" className="max-w-3xl space-y-4">
      <h1 id="status-title" className="text-3xl font-bold tracking-tight text-ink">
        Projektstatus
      </h1>
      <p className="leading-7 text-muted">
        Die lokale Anmeldung und Einstellungen sind vorbereitet. Gesundheitsmodule, Importfunktionen
        und Offline-Synchronisierung sind noch nicht umgesetzt.
      </p>
    </section>
  )
}
