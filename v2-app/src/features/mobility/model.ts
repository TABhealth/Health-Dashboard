import { Temporal } from '@js-temporal/polyfill'
import type { Tables } from '../../lib/database.types'
import { calculateProgress, type Activity } from '../routines/engine.ts'
import { daysBetween } from '../supplements/model.ts'

export type Exercise = Pick<
  Tables<'mobility_exercises'>,
  'id' | 'revision' | 'name' | 'region' | 'category' | 'instruction'
>
export type Step = { exercise: string; seconds: number; reps: number }
export type Program = Pick<
  Tables<'mobility_programs'>,
  'id' | 'revision' | 'name' | 'weekdays' | 'starts_on'
> & { steps: Step[] }
export type Session = Pick<
  Tables<'mobility_sessions'>,
  'id' | 'revision' | 'program_id' | 'program_revision' | 'seconds' | 'local_date' | 'skipped'
>
export type Data = { programs: Program[]; sessions: Session[]; exercises: Exercise[] }
export function latest(programs: Program[], day: string) {
  const map = new Map<string, Program>()
  for (const p of programs)
    if (p.starts_on <= day && (map.get(p.id)?.revision ?? 0) < p.revision) map.set(p.id, p)
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'))
}
export function mobilityPlan(
  data: Pick<Data, 'programs' | 'sessions'>,
  start: string,
  end: string,
): Activity[] {
  const completed = new Set(data.sessions.map((s) => s.program_id + ':' + s.local_date))
  return daysBetween(start, end).flatMap((date) =>
    latest(data.programs, date)
      .filter((p) => p.weekdays.includes(Temporal.PlainDate.from(date).dayOfWeek))
      .map((p): Activity => ({
        id: 'mobility:' + p.id + ':' + date,
        automatic: 'mobility',
        modulePath: '/mobilitaet',
        date,
        title: p.name,
        category: 'Mobilität & Haltung',
        routineId: null,
        versionId: null,
        localTime: null,
        durationMinutes: null,
        dayPeriod: null,
        exception: null,
        movedTo: null,
        status: completed.has(p.id + ':' + date) ? 'completed' : 'planned',
      })),
  )
}
export function totals(data: Data, start: string, end: string) {
  const entries = data.sessions.filter((s) => s.local_date >= start && s.local_date <= end)
  const plan = mobilityPlan(data, start, end)
  const { completed: done, ratio, planned } = calculateProgress(plan, { start, end, today: end })
  return {
    count: entries.length,
    seconds: entries.reduce((sum, s) => sum + s.seconds, 0),
    planned,
    done,
    rate: ratio === null ? null : Math.round(100 * ratio),
  }
}
export const clock = (n: number) =>
  [Math.floor(n / 60), n % 60].map((x) => String(x).padStart(2, '0')).join(':')
export const minutes = (seconds: number) =>
  (seconds / 60).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' min'
export const duration = (p: Program) => p.steps.reduce((n, x) => n + x.seconds, 0)
export const weekdays = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
export const categories = ['Dehnung', 'Mobilität', 'Haltung']
export const library: Exercise[] = [
  [
    'neck',
    'Nacken neigen',
    'Nacken',
    'Dehnung',
    'Aufrecht sitzen. Kopf langsam zur Seite neigen, Schultern locker lassen. Seite wechseln.',
  ],
  [
    'chin',
    'Kinn zurückziehen',
    'Nacken',
    'Haltung',
    'Blick geradeaus. Kinn waagerecht zurückziehen, kurz halten und lösen.',
  ],
  [
    'wall',
    'Wandgleiten',
    'Schultern',
    'Haltung',
    'Mit dem Rücken zur Wand stehen. Arme langsam nach oben und wieder nach unten führen.',
  ],
  [
    'shoulders',
    'Schulterkreisen',
    'Schultern',
    'Mobilität',
    'Schultern in lockeren Kreisen nach hinten führen. Anschließend die Richtung wechseln.',
  ],
  [
    'chest',
    'Brust öffnen',
    'Brust',
    'Dehnung',
    'Unterarm an einen Türrahmen legen. Oberkörper leicht wegdrehen. Seite wechseln.',
  ],
  [
    'cat',
    'Katze und Kuh',
    'Rücken',
    'Mobilität',
    'Im Vierfüßlerstand den Rücken langsam runden und wieder sanft strecken.',
  ],
  [
    'rotation',
    'Brustkorb drehen',
    'Rücken',
    'Mobilität',
    'Aufrecht sitzen, Arme vor der Brust kreuzen. Oberkörper abwechselnd zu beiden Seiten drehen.',
  ],
  [
    'hips',
    'Hüftbeuger dehnen',
    'Hüfte',
    'Dehnung',
    'Im halben Kniestand das Becken leicht nach vorne verlagern. Seite wechseln.',
  ],
  [
    'ankles',
    'Sprunggelenk mobilisieren',
    'Sprunggelenk',
    'Mobilität',
    'Im Schrittstand vorderes Knie über den Fuß schieben. Ferse am Boden lassen. Seite wechseln.',
  ],
  [
    'calves',
    'Wade dehnen',
    'Unterschenkel',
    'Dehnung',
    'An der Wand abstützen. Einen Fuß zurückstellen und Ferse absenken. Seite wechseln.',
  ],
  [
    'balance',
    'Aufrechter Stand',
    'Ganzkörper',
    'Haltung',
    'Gewicht gleichmäßig auf beide Füße verteilen. Scheitel nach oben ausrichten und Schultern lösen.',
  ],
  [
    'pelvis',
    'Becken kippen',
    'Becken',
    'Mobilität',
    'In Rückenlage die Beine aufstellen. Becken langsam vor und zurück kippen.',
  ],
].map(([id, name, region, category, instruction]) => ({
  id,
  name,
  region,
  category,
  instruction,
  revision: 0,
}))
