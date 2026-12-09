import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { it, expect, vi } from 'vitest'
import type { Tables } from '../../lib/database.types'
import { SetLine } from './SetLine'
it('saves comma decimal weights without changing repetitions', async () => {
  const commit = vi.fn(async () => {})
  const row = {
    id: 'synthetic',
    kg: 10,
    reps: 8,
    seconds: null,
    done: false,
  } as Tables<'strength_sets'>
  render(<SetLine row={row} index={0} timed={false} commit={commit} />)
  const input = screen.getByLabelText('Gewicht in kg')
  fireEvent.change(input, { target: { value: '12,5' } })
  fireEvent.blur(input)
  await waitFor(() => expect(commit).toHaveBeenCalledWith({ kg: 12.5 }))
})
it('uses hold duration for timed exercises', () => {
  render(
    <SetLine
      row={
        {
          id: 'synthetic',
          kg: null,
          reps: null,
          seconds: 30,
          done: false,
        } as Tables<'strength_sets'>
      }
      index={0}
      timed
      commit={async () => {}}
    />,
  )
  expect(screen.getByLabelText('Haltedauer in Sekunden')).toHaveValue('30')
  expect(screen.queryByLabelText('Gewicht in kg')).toBeNull()
})
