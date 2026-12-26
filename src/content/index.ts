import raw from './content.json' with { type: 'json' }
import type { Dua, Meeting, NoSetDua, Sight, StepText } from '../types.ts'

export const content = raw as unknown as {
  duas: Record<string, Dua>
  steps: Record<string, StepText>
  none: Record<string, NoSetDua>
  people: Record<string, Meeting>
  places: Record<string, Sight>
}

/** Whose Quran text the verses follow. Its licence asks for this link. */
export const QURAN_TEXT = 'https://tanzil.net'

export function dua(id: string): Dua {
  const found = content.duas[id]
  if (!found) throw new Error(`Unknown dua ${id}`)
  return found
}

export function step(id: string): StepText {
  const found = content.steps[id]
  if (!found) throw new Error(`Unknown step ${id}`)
  return found
}

export function noSetDua(place: string): NoSetDua {
  const found = content.none[place]
  if (!found) throw new Error(`No "none established" entry for ${place}`)
  return found
}

export type ShownDua = Extract<Dua, { arabic: string[] }>
/** A dua as the film shows it: whole, or the first phrases that docs/content.md names for the film. */
export function filmDua(id: string): ShownDua & { inPart: boolean } {
  const whole = dua(id)
  if (whole.status === 'checking') throw new Error(`${id} has no text to show`)
  if (!whole.film) return { ...whole, inPart: false }
  const { phrases, sentences } = whole.film
  return {
    ...whole, inPart: true,
    arabic: [whole.arabic.join(' ').split('،').slice(0, phrases).join('،')],
    say: whole.say.split(',').slice(0, phrases).join(','),
    meaning: whole.meaning.split(/(?<=\.) /).slice(0, sentences).join(' '),
  }
}
