import { Temporal } from '@js-temporal/polyfill'
import { dayNumber } from '../body/analytics/prepare'

const phrases = [
  ['Guten Morgen!', 'Bereit für den Tag?', 'Ein neuer Tag beginnt.', 'Dein Tag im Überblick.'],
  [
    'Willkommen zurück!',
    'Dein Tag auf einen Blick.',
    'Zeit für einen kurzen Check-in.',
    'Alles Wichtige im Überblick.',
  ],
  [
    'Guten Abend!',
    'Dein Tag im Rückblick.',
    'Zeit für deinen Tagesüberblick.',
    'So sieht dein Tag aus.',
  ],
]

export function dashboardGreeting(zone: string, now = Date.now()) {
  const local = Temporal.Instant.fromEpochMilliseconds(now).toZonedDateTimeISO(zone)
  const choices = phrases[local.hour < 11 ? 0 : local.hour < 18 ? 1 : 2]
  const index = dayNumber(local.toPlainDate().toString()) % choices.length
  return choices[(index + choices.length) % choices.length]
}
