// Practising the words of duas from finished steps. Holds IDs only: every word comes from docs/content.md.
// Two rules keep this respectful. Quran text is never cut, and words that do not come next are never placed.
import { dua, step, type ShownDua } from '../content/index.ts'
import { RETURN_DUA } from '../journey/plans.ts'

/** Duas with enough phrases to put in order. The others are too short, a companion's words, or Quran. */
const IN_PHRASES = ['D03', 'D11', 'D13', 'D17']
/** For each dua, two others whose real meanings are offered beside its own. */
const OTHER_MEANINGS: Record<string, readonly [string, string]> = {
  D01: ['D02', 'D05'], D02: ['D01', 'D17'], D03: ['D08', 'D05'], D05: ['D06', 'D08'], D06: ['D05', 'D09'], D07: ['D06', 'D01'],
  D08: ['D05', 'D10'], D09: ['D10', 'D17'], D10: ['D09', 'D06'], D11: ['D08', 'D03'], D12: ['D06', 'D03'], D13: ['D03', 'D12'],
  D15: ['D01', 'D06'], D16: ['D05', 'D17'], D17: ['D02', 'D06'],
}
/** For each dua, two others whose occasions are offered. D01 and D02 never meet: only "Umrah" and "Hajj" tell them apart. */
const OTHER_TIMES: Record<string, readonly [string, string]> = {
  D01: ['D05', 'D17'], D02: ['D06', 'D10'], D05: ['D06', 'D08'], D06: ['D05', 'D09'], D08: ['D10', 'D05'], D09: ['D08', 'D17'], D10: ['D09', 'D06'],
  D17: ['D05', 'D08'],
}
/** D14 has the same words as D07. D04 is only for someone who fears being stopped, so it is left out. */
const SAME: Record<string, string> = { D14: 'D07' }
/** Said on the way home, so it belongs to the last step. */
const HOME = { step: 'H9', dua: RETURN_DUA }

export type Phrase = { arabic: string; say: string }
export type Exercise =
  | { kind: 'next'; dua: string; phrases: Phrase[] }
  | { kind: 'meaning' | 'when'; dua: string; choices: string[] }     // dua IDs, mixed; `dua` is the right one

const shown = (id: string): ShownDua => {
  const found = dua(id)
  if (found.status === 'checking') throw new Error(`${id} has no text to practise`)
  return found
}
/** The phrases between commas. Joined with spaces they are the exact text again. */
export function phrasesOf(id: string): Phrase[] {
  const { arabic, say } = shown(id)
  const cut = (text: string, comma: string): string[] => {
    const parts = text.split(comma).map((part) => part.trim())
    return parts.map((part, i) => (i < parts.length - 1 ? part + comma : part))
  }
  const said = cut(say, ',')
  return cut(arabic.join(' '), '\u060c').map((words, i) => ({ arabic: words, say: said[i]! }))
}

/** What can be practised from these steps, without repeats. */
export const practiceFor = (steps: readonly string[]): string[] =>
  [...new Set(steps.flatMap((id) => [...step(id).duas, ...(id === HOME.step ? [HOME.dua] : [])]).map((id) => SAME[id] ?? id))].filter((id) => id in OTHER_MEANINGS)

const mixed = <T>(list: readonly T[], random: () => number): T[] =>
  list.map((item) => ({ item, at: random() })).sort((a, b) => a.at - b.at).map(({ item }) => item)

export function exercisesFor(id: string, random: () => number = Math.random): Exercise[] {
  const meanings = OTHER_MEANINGS[id], times = OTHER_TIMES[id]
  return [
    ...(IN_PHRASES.includes(id) ? [{ kind: 'next' as const, dua: id, phrases: phrasesOf(id) }] : []),
    ...(meanings ? [{ kind: 'meaning' as const, dua: id, choices: mixed([id, ...meanings], random) }] : []),
    ...(times ? [{ kind: 'when' as const, dua: id, choices: mixed([id, ...times], random) }] : []),
  ]
}
/** Up to three phrases to choose from once `placed` are in place: the next one, and some that come later. */
export const offered = (phrases: readonly Phrase[], placed: number, random: () => number = Math.random): number[] =>
  mixed([placed, ...mixed(phrases.map((_, i) => i).slice(placed + 1), random).slice(0, 2)].filter((i) => i < phrases.length), random)
