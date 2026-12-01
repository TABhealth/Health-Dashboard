import { Card, EmptyState, PageHeader } from '../components/ui'
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} description="Dieser Bereich ist in Vorbereitung." />
      <Card>
        <h2 className="font-semibold">Noch nicht verfügbar</h2>
        <div className="mt-3">
          <EmptyState>
            Hier werden künftig passende Funktionen erscheinen. Es werden noch keine
            Gesundheitsdaten erfasst.
          </EmptyState>
        </div>
      </Card>
    </div>
  )
}
