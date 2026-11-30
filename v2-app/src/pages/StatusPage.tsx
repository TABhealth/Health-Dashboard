export function StatusPage() {
  return (
    <section aria-labelledby="status-title" className="max-w-3xl space-y-4">
      <h1 id="status-title" className="text-3xl font-bold tracking-tight text-slate-950">
        Projektstatus
      </h1>
      <p className="leading-7 text-slate-700">
        Die technische V2-Grundlage ist vorbereitet. Datenbank, Anmeldung, Gesundheitsmodule,
        Importfunktionen und Offline-Synchronisierung sind bewusst noch nicht umgesetzt.
      </p>
    </section>
  )
}
