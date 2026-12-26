// The saved format and its rules. Pure, so Node can test it; store.ts does the browser part.
import type { Book, JourneyId, JourneySave, SaveV1, Spot } from '../types.ts'

export const emptyJourney = (): JourneySave => ({ current: null, done: [] })
export const emptySave = (): SaveV1 => ({
  version: 1,
  journeys: { umrah: emptyJourney(), hajj: emptyJourney() },
  pilgrim: null,
  leaveMinaOn: '12',
  last: null,
  settings: { motion: 'system', quality: 'auto', arabicSize: 'standard', stick: 'right' },
})

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback

const some = (places: Record<string, Spot>): Pick<JourneySave, 'places'> => (Object.keys(places).length > 0 ? { places } : {})

function journey(v: unknown): JourneySave {
  if (!isObject(v)) return emptyJourney()
  const done = Array.isArray(v.done) ? v.done.filter((id): id is string => typeof id === 'string') : []
  const places: Record<string, Spot> = {}
  for (const [stepId, p] of Object.entries(isObject(v.places) ? v.places : {})) {
    if (isObject(p) && typeof p.actId === 'string' && Number.isInteger(p.units) && (p.units as number) >= 0) places[stepId] = { actId: p.actId, units: p.units as number }
  }
  return { current: typeof v.current === 'string' ? v.current : null, done: [...new Set(done)], ...some(places) }
}

const ids = (v: unknown, kind: RegExp): string[] =>
  [...new Set(Array.isArray(v) ? v.filter((id): id is string => typeof id === 'string' && kind.test(id)) : [])]
function book(v: unknown): Pick<SaveV1, 'book'> {
  if (!isObject(v)) return {}
  const found: Book = { seen: ids(v.seen, /^L\d+$/), met: ids(v.met, /^P\d+$/), practised: ids(v.practised, /^D\d+$/) }
  return found.seen.length + found.met.length + found.practised.length > 0 ? { book: found } : {}
}
/** Adds one thing to the travel book. */
export function enterInBook(save: SaveV1, part: keyof Book, id: string): SaveV1 {
  const now = save.book ?? { seen: [], met: [], practised: [] }
  return now[part].includes(id) ? save : { ...save, book: { ...now, [part]: [...now[part], id] } }
}

export type ParseResult = { status: 'ok' | 'unreadable' | 'newer'; save: SaveV1 }

/** Never throws. Fields that make no sense fall back to their defaults. */
export function parseSave(text: string | null): ParseResult {
  if (text === null) return { status: 'ok', save: emptySave() }
  let raw: unknown
  try { raw = JSON.parse(text) } catch { return { status: 'unreadable', save: emptySave() } }
  if (!isObject(raw) || typeof raw.version !== 'number') return { status: 'unreadable', save: emptySave() }
  if (raw.version > 1) return { status: 'newer', save: emptySave() }
  const journeys = isObject(raw.journeys) ? raw.journeys : {}
  const settings = isObject(raw.settings) ? raw.settings : {}
  const pilgrims = ['tariq', 'nadia', 'sami', 'hana'] as const
  return {
    status: 'ok',
    save: {
      version: 1,
      journeys: { umrah: journey(journeys.umrah), hajj: journey(journeys.hajj) },
      pilgrim: pilgrims.find((id) => id === raw.pilgrim) ?? null,
      last: raw.last === 'umrah' || raw.last === 'hajj' ? raw.last : null,
      ...book(raw.book),
      leaveMinaOn: oneOf(raw.leaveMinaOn, ['12', '13'], '12'),
      settings: {
        motion: oneOf(settings.motion, ['system', 'reduced', 'full'], 'system'),
        quality: oneOf(settings.quality, ['auto', 'low', 'high'], 'auto'),
        arabicSize: oneOf(settings.arabicSize, ['standard', 'large'], 'standard'),
        stick: oneOf(settings.stick, ['right', 'left'], 'right'),
        ...(isObject(settings.film) ? { film: { speed: oneOf(settings.film.speed, ['slower', 'normal', 'faster'], 'normal'), wait: settings.film.wait === true } } : {}),
      },
    },
  }
}

/** Keeps only steps that exist, and works out the current one from what is done. */
export function repair(save: SaveV1, orders: Record<JourneyId, readonly string[]>): SaveV1 {
  const fix = (id: JourneyId): JourneySave => {
    const { current, done, places = {} } = save.journeys[id]
    const kept = done.filter((s) => orders[id].includes(s))
    const started = kept.length > 0 || current !== null
    return {
      current: started ? orders[id].find((s) => !kept.includes(s)) ?? null : null, done: kept,
      ...some(Object.fromEntries(Object.entries(places).filter(([s]) => orders[id].includes(s)))),
    }
  }
  return { ...save, journeys: { umrah: fix('umrah'), hajj: fix('hajj') } }
}

/** Remembers where the player is inside a step, or forgets it when `spot` is left out. */
export function markPlace(save: SaveV1, id: JourneyId, stepId: string, spot?: Spot): SaveV1 {
  const { places: { [stepId]: _old, ...others } = {}, ...rest } = save.journeys[id]
  return { ...save, journeys: { ...save.journeys, [id]: { ...rest, ...some(spot ? { ...others, [stepId]: spot } : others) } } }
}

export function markDone(save: SaveV1, id: JourneyId, stepId: string, order: readonly string[]): SaveV1 {
  const after = markPlace(save, id, stepId)
  const before = after.journeys[id]
  const done = before.done.includes(stepId) ? before.done : [...before.done, stepId]
  const current = order.find((s) => !done.includes(s)) ?? null
  return { ...after, journeys: { ...after.journeys, [id]: { ...before, current, done } } }
}

/** Starts one journey afresh. `inBook` says which book entries belong to a step. What the other journey has learned stays. */
export function clearJourney(save: SaveV1, id: JourneyId, order: readonly string[], inBook: (stepId: string) => readonly string[]): SaveV1 {
  const { done } = save.journeys[id === 'umrah' ? 'hajj' : 'umrah']
  const kept = new Set(done.flatMap(inBook))
  const gone = new Set(order.filter((s) => !done.includes(s)).flatMap(inBook).filter((entry) => !kept.has(entry)))
  const left = (list: readonly string[]): string[] => list.filter((entry) => !gone.has(entry))
  const { book } = save
  return { ...save, journeys: { ...save.journeys, [id]: emptyJourney() }, ...(book ? { book: { seen: left(book.seen), met: left(book.met), practised: left(book.practised) } } : {}) }
}

export const isFinished = (save: SaveV1, id: JourneyId, order: readonly string[]): boolean =>
  order.every((s) => save.journeys[id].done.includes(s))
