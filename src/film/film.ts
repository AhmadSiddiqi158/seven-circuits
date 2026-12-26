// A film is a list of shots. Everything on screen follows from the shot and the seconds since it began,
// so any moment can be shown at once: next, back and the progress bar all work the same way.
import { filmDua } from '../content/index.ts'
import { PLANS } from '../journey/plans.ts'
import type { Act, JourneyId, Pose } from '../types.ts'

export type View = {
  /** Degrees round the pilgrim: 0 in front, 90 on their right, 180 behind. */
  angle: number
  /** Metres from the pilgrim, above the ground, and the height looked at. */
  far: number; high: number; aim: number
  fov: number
  /** Degrees added slowly over the shot. */
  sweep?: number
  /** For walking shots: metres looked ahead, and how far the camera and its aim sit to the right and left. */
  ahead?: number; outside?: number; inward?: number
}
/**
 * Where the pilgrim walks, as stops: a zone (`wash`), a zone and metres from it (`wash+0.6,0`), or a point (`@0,10`).
 * Or a part of the tawaf ring, as shares of a circuit from the start line.
 */
export type Walk = readonly string[] | { ring: readonly [from: number, to: number] }

export type Shot = {
  id: string; step: string
  /** An act in the plans, as "step/act". It gives the place, the light and the clothes. */
  act: string
  /** Where the act's own light or clothes do not fit the moment. */
  but?: Partial<Pick<Act, 'time' | 'outfit'>>
  /** The least time. A shot always lasts long enough to read its words. */
  seconds: number
  /** What happens and why, in one or two short sentences. Null keeps the words of the shot before on screen. */
  say: string | null
  dua?: string
  walk: Walk
  pace?: number
  /** What the pilgrim turns to after walking, written like a stop. Otherwise the zone decides. */
  face?: string
  /** Poses by seconds from the start of the shot. */
  poses?: readonly (readonly [at: number, pose: Pose])[]
  /** Seconds at which a pebble is thrown, and at which pillar. */
  throws?: { pillar: string; at: readonly number[] }
  /** Things picked up, by seconds from the start: a zone name. */
  takes?: readonly (readonly [at: number, zone: string])[]
  /** Shown in place of a count, where the film only tells of it. */
  note?: string
  /** Salma stays away where she would block the view. */
  alone?: boolean
  /** What the counter shows, by seconds from the start. */
  count?: { label: string; total: number; done: readonly (readonly [at: number, done: number])[] }
  view: View
}
export type Film = { journey: JourneyId; shots: readonly Shot[] }

const words = (text: string): number => text.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length
/** Seconds to read a shot's words: the caption at 160 words a minute, then once through the dua and its meaning. */
export function readingTime({ say, dua }: Pick<Shot, 'say' | 'dua'>): number {
  if (say === null) return 0
  const shown = dua ? filmDua(dua) : null
  return (say ? 1 + words(say) * 0.375 : 0) + (shown ? 1.5 + words(shown.arabic.join(' ')) * 0.6 + words(shown.meaning) * 0.375 : 0)
}

export const actOf = (shot: Shot): Act => {
  const [step = '', id] = shot.act.split('/')
  const act = PLANS[step]?.acts.find((a) => a.id === id)
  if (!act) throw new Error(`No act ${shot.act}`)
  return shot.but ? { ...act, ...shot.but } : act
}
/** Two shots share a set when nothing has to be built between them. */
export const setOf = (shot: Shot): string => { const act = actOf(shot); return `${act.place}/${act.time}` }

export type Words = { say: string; dua: string | null }
export type Cut = { shot: Shot; start: number; seconds: number; words: Words }
export type Timeline = {
  readonly cuts: readonly Cut[]
  readonly seconds: number
  /** The first cut of each step. */
  readonly steps: readonly { stepId: string; start: number; end: number; first: number }[]
}

export function timelineOf(film: Film): Timeline {
  let start = 0, unread = 0                                         // seconds the words on screen still need
  let words: Words = { say: '', dua: null }
  const cuts = film.shots.map((shot, i) => {
    if (shot.say !== null) { words = { say: shot.say, dua: shot.dua ?? null }; unread = readingTime(shot) }
    // Quick shots that share their words share the reading time too. The last of them waits for the reader.
    const lastOfThese = film.shots[i + 1]?.say !== null
    const seconds = lastOfThese ? Math.max(shot.seconds, unread) : shot.seconds
    unread -= seconds
    const cut = { shot, start, seconds, words }
    start += seconds
    return cut
  })
  const steps: { stepId: string; start: number; end: number; first: number }[] = []
  cuts.forEach((cut, i) => {
    const end = cut.start + cut.seconds
    const last = steps.at(-1)
    if (last?.stepId === cut.shot.step) last.end = end
    else steps.push({ stepId: cut.shot.step, start: cut.start, end, first: i })
  })
  return { cuts, seconds: start, steps }
}

/** The last item that has begun at `t`, or -1. The list is ordered by time. */
export function begun<T>(list: readonly T[], startOf: (item: T) => number, t: number): number {
  let found = -1
  while (found + 1 < list.length && startOf(list[found + 1]!) <= t + 1e-6) found++
  return found
}
/** The value set most recently at or before `t`. */
export const latest = <T,>(list: readonly (readonly [at: number, value: T])[] = [], t: number): T | undefined => list[begun(list, ([at]) => at, t)]?.[1]
