import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import { PhotosSection } from './PhotosSection'

vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ client: {} }) }))
vi.mock('./progressPhotos', () => ({
  perspectives: { front: 'Vorne', side: 'Seitlich', back: 'Hinten' },
  validMonth: (value: string) => /^\d{4}-\d{2}$/.test(value),
  createPhotoService: () => ({
    months: async () => ['2026-11', '2026-10'],
    slots: async () => [],
  }),
}))
it('ordnet Vergleichsmonate mit passenden Beschriftungen unabhängig von der Auswahl alt links, neu rechts', async () => {
  render(<PhotosSection owner="synthetic" timezone="UTC" />)
  await waitFor(() => expect(screen.getByLabelText('Fotomonat')).toHaveValue('2026-11'))
  fireEvent.click(screen.getByRole('button', { name: 'Monate vergleichen' }))
  const captions = () =>
    [...document.querySelectorAll('figcaption')].map((node) => node.textContent)
  await waitFor(() => expect(captions()).toEqual(['Oktober 2026', 'November 2026']))
  fireEvent.change(screen.getByLabelText('Fotomonat'), { target: { value: '2026-10' } })
  fireEvent.change(screen.getByLabelText('Vergleichsmonat'), { target: { value: '2026-11' } })
  await waitFor(() => expect(captions()).toEqual(['Oktober 2026', 'November 2026']))
})
