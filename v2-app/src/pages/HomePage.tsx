export function HomePage() {
  return (
    <section aria-labelledby="page-title" className="max-w-3xl space-y-8">
      <div className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-widest text-teal-700">
          V2-Grundlage
        </p>
        <h1
          id="page-title"
          className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl"
        >
          Health OS 2027
        </h1>
        <p className="max-w-2xl text-lg leading-8 text-slate-700">
          Diese App-Hülle bereitet eine private, verständliche Selbstbeobachtung vor. Es werden noch
          keine Gesundheitsdaten erfasst oder gespeichert.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold">Sicherer Start</h2>
          <p className="mt-2 text-slate-700">
            Supabase, Anmeldung und Datenspeicherung folgen erst nach einer separaten, überprüfbaren
            Datenbankmigration.
          </p>
        </article>
        <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold">Schrittweise Entwicklung</h2>
          <p className="mt-2 text-slate-700">
            Die künftigen Module werden klein, testbar und ohne medizinische Bewertungen ergänzt.
          </p>
        </article>
      </div>
    </section>
  )
}
