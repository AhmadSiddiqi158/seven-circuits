// Pure helpers for the travel book and what was found on the way. Tested in test/ui.test.ts.
import { content } from '../content/index.ts'
import type { Meeting, SaveV1, Sight } from '../types.ts'

const helped = (person: Meeting): string => `you ${person.ask ? 'helped' : 'met'} ${person.who}`
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** "The washing place, and you helped Farida." for the IDs that are new in the book. */
export function foundLine(ids: readonly string[]): string | null {
  const items = [...ids.flatMap((id) => content.places[id]?.title ?? []), ...ids.flatMap((id) => (content.people[id] ? helped(content.people[id]) : []))]
  const last = items.pop()
  if (!last) return null
  return `New in your travel book: ${items.length > 0 ? `${items.join(', ')}, and ${last}` : last}.`
}

/** A step learned in either journey fills its page once. */
export const isFilled = (save: SaveV1, stepId: string): boolean => Object.values(save.journeys).some((j) => j.done.includes(stepId))

export function pageOf(save: SaveV1, stepId: string): { found: Sight[]; met: string[] } {
  const { seen = [], met = [] } = save.book ?? {}
  return {
    found: seen.flatMap((id) => content.places[id] ?? []).filter((sight) => sight.step === stepId),
    met: met.flatMap((id) => content.people[id] ?? []).filter((person) => person.step === stepId).map((person) => `${capital(helped(person))}.`),
  }
}

/** The page filled last in the journey played last. */
export function newestPage(save: SaveV1, steps: readonly string[]): string | null {
  const inLast = save.last ? save.journeys[save.last].done : []
  return inLast.filter((id) => steps.includes(id)).at(-1) ?? steps.filter((id) => isFilled(save, id)).at(-1) ?? null
}
