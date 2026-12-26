// Where the optional extras are: people to meet (P) and places to look closer at (L).
// What they say is in docs/content.md, Part 5. Nothing here is ever needed to finish a step.
import { content } from '../content/index.ts'
import type { PlaceId, Vec2 } from '../types.ts'

export type Extra = Vec2 & {
  id: string; step: string; place: PlaceId; acts: readonly string[]
  /** Not offered after the first part of an act: the pilgrim is busy then. The next act may offer it again. */
  early?: boolean
}
const at = (id: string, place: PlaceId, x: number, z: number, acts: string, early = false): Extra =>
  ({ id, step: (content.people[id] ?? content.places[id])!.step, place, x, z, acts: acts.split(' '), ...(early ? { early } : {}) })

export const EXTRAS: readonly Extra[] = [
  at('P1', 'miqat', 4.2, 8.5, 'dress intend', true), at('L1', 'miqat', -7, 8, 'dress intend', true),
  at('P2', 'haram', 9.5, 36, 'enter'), at('L2', 'haram', -6, 37, 'enter'),
  at('L3', 'haram', 23.5, 10, 'prayer', true),
  at('P3', 'haram', 29, -6, 'zamzam'), at('L4', 'haram', 22, -24, 'zamzam'),
  at('P4', 'masaa', -4.6, 25.5, 'sai'), at('L5', 'masaa', 4.6, 24, 'sai'),
  at('P5', 'masaa', 3.2, -26.2, 'hair'),
  at('L6', 'lodging', 3.9, -4.2, 'dress intend', true), at('P6', 'mina', -3.6, 18.8, 'mina'), at('L7', 'mina', 4.4, 4.8, 'mina'),
  at('P7', 'arafat', 7, 5, 'arrive stand', true), at('L8', 'arafat', 13.5, -12.5, 'arrive stand', true),
  at('P8', 'muzdalifah', 2.6, 11, 'arrive pebbles'), at('L9', 'muzdalifah', 1.4, -14, 'arrive pebbles'),
  at('P9', 'mina', -8.4, 21.6, 'sacrifice'), at('L10', 'mina', -19.4, 17, 'sacrifice'),
  at('L11', 'mina', 10, 21, 'hair'),
  at('P10', 'haram', 9.5, 35, 'tawaf'),
  at('P11', 'jamarat', 1.6, 42, 'day11', true), at('L12', 'jamarat', -10.2, 13, 'day11', true),
  at('P12', 'haram', -1.6, 34, 'tawaf'),
]
export const REACH = 2                                              // metres

export const extrasFor = (stepId: string, actId: string): readonly Extra[] => EXTRAS.filter((e) => e.step === stepId && e.acts.includes(actId))
/** The ids a step can add to the travel book. */
export const bookEntries = (stepId: string): string[] => EXTRAS.filter((e) => e.step === stepId).map((e) => e.id)
export const isMeeting = (id: string): boolean => id in content.people

/** What the action button says. `known`: already in the travel book. */
export function buttonFor(id: string, known: boolean): string {
  const who = content.people[id]?.who
  return who ? `Talk to ${who}` : known ? 'Look again' : 'Look closer'
}
/** The same in a list, away from the place itself. */
export const listedAs = (id: string): string => (isMeeting(id) ? buttonFor(id, false) : `Look closer: ${content.places[id]!.title}`)
