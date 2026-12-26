// Pure helpers for the film: what is announced, and the same film told on one page. Tested in test/ui.test.ts.
import { content, filmDua } from '../content/index.ts'
import type { Cut, Timeline } from '../film/film.ts'
import type { JourneyId } from '../types.ts'

/** 98.4 seconds is "1:38". */
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

export const tryLabel = (stepId: string): string => (stepId === 'H0' ? 'Try Umrah yourself' : 'Try this step yourself')

/** Captions about the film itself. They mean nothing on a page. */
const ABOUT_THE_FILM = /The film moves quickly/

const sentence = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`)
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** "Circuits 2 to 6." when this shot begins a run of quick ones that share their words. */
export function quickRun({ cuts }: Timeline, cut: Cut): string | null {
  const same = cuts.filter((c) => c.words === cut.words)
  const first = same[0]?.shot.count, last = same.at(-1)?.shot.count
  if (same.length < 2 || !first || !last) return null
  return `${capital(first.label)} ${first.done[0]?.[1]} to ${last.done.at(-1)?.[1]}.`
}

/** What a screen reader hears when the words change: the caption, then the dua's title, transliteration and meaning. */
export function spoken(timeline: Timeline, cut: Cut): string {
  const run = quickRun(timeline, cut)
  const dua = cut.words.dua ? filmDua(cut.words.dua) : null
  return [
    cut.words.say,
    run && !cut.words.say.toLowerCase().includes(run.slice(0, -1).toLowerCase()) && run,
    ...(dua ? [dua.title, dua.inPart && 'Part of the words', dua.say, dua.meaning] : []),
  ].filter((part) => typeof part === 'string' && part !== '').map((part) => sentence(part as string)).join(' ')
}

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven']
export type StoryPart = { say: string } | { dua: string } | { count: string }

/** Each step of the film as a list of sentences, duas and counts, in the order of the film. */
export function storyOf({ cuts, steps }: Timeline): { stepId: string; title: string; parts: StoryPart[] }[] {
  return steps.map(({ stepId, first }, i) => {
    const mine = cuts.slice(first, steps[i + 1]?.first)
    const parts: StoryPart[] = []
    mine.forEach((cut, at) => {
      const { say, dua, count } = cut.shot
      if (say && !ABOUT_THE_FILM.test(say)) parts.push({ say })
      if (dua) parts.push({ dua })
      // The count is told once, after its last shot.
      if (count && !mine.slice(at + 1).some((c) => c.shot.count?.label === count.label)) parts.push({ count: `${NUMBERS[count.total] ?? count.total} ${count.label}.` })
    })
    return { stepId, title: content.steps[stepId]?.title ?? '', parts }
  })
}

/** What each film leaves out, and the step that has it. */
export const LEFT_OUT: Record<JourneyId, [text: string, stepId: string][]> = {
  umrah: [
    ['All the words said on Safa and Marwah', 'U6'], ["The optional words in sa'i", 'U6'],
    ['When the talbiyah stops: for most schools, at the start of tawaf', 'U3'], ['What a woman on her period does about tawaf', 'U3'],
    ['Where the four schools differ', 'U3'],
  ],
  hajj: [
    ['The Umrah in full', 'U1'], ['The takbir of the days after the 10th', 'H8'], ['The acts of the 10th in another order', 'H6'],
    ['What someone does who cannot find or afford an animal', 'H5'], ['What a woman on her period does about tawaf', 'H7'],
    ['Where the four schools differ', 'H3'],
  ],
}
