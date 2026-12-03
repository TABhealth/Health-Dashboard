import { fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { BodySettingsForm } from './BodyForms'
import { syntheticHistory } from './analytics/synthetic'

it('zeigt den Hinweis zur Zielentfernung nur bei einer tatsächlich vorgesehenen Entfernung', () => {
  const save = vi.fn()
  render(
    <BodySettingsForm
      settings={syntheticHistory().settings[0]}
      timezone="UTC"
      busy={false}
      onSave={save}
      onCancel={() => {}}
    />,
  )
  expect(
    screen.queryByText('Beim Speichern wird das bestehende Ziel entfernt.'),
  ).not.toBeInTheDocument()
  expect(screen.getByText(/Das Ausgangsgewicht wird bewusst eingetragen/)).not.toBeVisible()
  fireEvent.change(screen.getByLabelText('Zielgewicht (kg)'), { target: { value: '' } })
  expect(screen.getByRole('status')).toHaveTextContent(
    'Beim Speichern wird das bestehende Ziel entfernt.',
  )
  expect(save).not.toHaveBeenCalled()
  fireEvent.click(screen.getByLabelText('Informationen: Größe & Ziel'))
  expect(screen.getByText(/Das Ausgangsgewicht wird bewusst eingetragen/)).toBeVisible()
})
