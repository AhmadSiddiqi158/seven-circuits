// Pure helpers for the words on screen. Religious text comes from content.json and is only tidied here:
// internal IDs become titles, and notes meant for the builders are left out. Tested in test/ui.test.ts.
import { content } from '../content/index.ts'
import type { Dua, DuaRef, JourneyId, PilgrimId, StepText } from '../types.ts'

export type Row = { label: string; text: string }
type ShownDua = Exclude<Dua, { status: 'checking' }>

export const NOT_REVIEWED = 'This content has not been reviewed by a scholar.'
export const ASK_SCHOLAR = 'For your own situation, ask a scholar you trust.'

/** Duas that content.md keeps for "More detail". */
export const DETAIL_ONLY = ['D04']

export const JOURNEY_NAME: Record<JourneyId, string> = { umrah: 'Umrah', hajj: 'Hajj' }
/** How long each film takes, to the nearest minute. A test compares it with the films. */
export const FILM_MINUTES = 5
export const PILGRIMS: { id: PilgrimId; name: string; who: string }[] = [
  { id: 'tariq', name: 'Tariq', who: 'a man' },
  { id: 'nadia', name: 'Nadia', who: 'a woman' },
  { id: 'sami', name: 'Sami', who: 'a boy' },
  { id: 'hana', name: 'Hana', who: 'a girl' },
]

/** Where each step goes, for "Go on to ...". */
const DESTINATION: Record<string, string> = {
  U1: 'the miqat', U2: 'the Sacred Mosque', U3: 'tawaf', U4: 'Maqam Ibrahim', U5: 'Zamzam', U6: 'Safa and Marwah', U7: 'the haircut',
  H0: 'Umrah first', H1: 'Mina, on the 8th', H2: 'Arafat, on the 9th', H3: 'Muzdalifah', H4: 'the Jamarat, on the 10th',
  H5: 'the sacrifice', H6: 'the haircut', H7: 'tawaf al-ifadah', H8: 'the three jamarat', H9: 'the farewell tawaf',
}
export const destination = (stepId: string): string => DESTINATION[stepId] ?? content.steps[stepId]?.title ?? 'the next step'

/** Titles for one narrow line, where the full one does not fit. */
const SHORT_TITLE: Record<string, string> = {
  U2: 'The Sacred Mosque', U4: 'Maqam Ibrahim', U5: 'Zamzam', U6: "Sa'i", U7: 'The haircut',
  H1: 'The 8th', H2: 'The 9th', H3: 'Muzdalifah', H4: 'The 10th', H5: 'The sacrifice', H6: 'The haircut', H7: 'Back in Makkah', H8: '11th to 13th',
}
export const shortTitle = (stepId: string): string => SHORT_TITLE[stepId] ?? content.steps[stepId]?.title ?? ''

const BUILDER_NOTES = [/\s*Show it only under "More detail"\./g, /, with the difference shown under "More detail"/g, /; see Part 4/g]

/** Content text ready to show: no builders' notes, and "D11" or "U6" replaced by the title it stands for. */
export function tidy(text: string): string {
  const clean = BUILDER_NOTES.reduce((t, note) => t.replace(note, ''), text)
  return clean.replace(/\b([DUH]\d{1,2})\b/g, (id) => {
    const title = content.duas[id]?.title ?? content.steps[id]?.title
    return title ? `“${title}”` : id
  })
}

const CITATION = /\s*\([^()]*\b(?:Sahih|Sunan|Quran|Musannaf|Jami'|KE|DAI|MIH|MMI|IQA|islamweb)\b[^()]*\)/g
/** The same sentence without its source in brackets, for the main text. More detail keeps the source. */
export const withoutSources = (text: string): string => tidy(text).replace(CITATION, '')

export const sentences = (text: string): string[] => text.split(/(?<=[.!?])\s+/).filter(Boolean)

/** Sami follows the men's instructions and Hana the women's. */
export function lineFor(step: StepText, pilgrim: PilgrimId): Row | null {
  const men = pilgrim === 'tariq' || pilgrim === 'sami'
  const text = men ? step.men : step.women
  return text ? { label: men ? 'For men and boys' : 'For women and girls', text: withoutSources(text) } : null
}

const rows = (...pairs: [string, string | null | undefined][]): Row[] =>
  pairs.flatMap(([label, text]) => (text ? [{ label, text: tidy(text) }] : []))

export const stepRows = (s: StepText): Row[] => rows(
  ['Level', s.level], ['Schools', s.schools], ['Women', s.women], ['Men', s.men],
  ['Way', s.way], ['Story', s.story], ['Choice', s.choice], ['Note', s.note],
)

export function duaRows(d: Dua): Row[] {
  if (d.status === 'checking') return []
  return rows(
    [/graders differ/i.test(d.source) ? 'Scholars grade this report differently' : 'Source', d.source],
    ['Status', d.statusNote], ['How', d.how], ['When it stops', d.stops], ['Note', d.note],
  )
}

const SHORT_NAMES: Record<string, string> = {
  KE: 'Kuwaiti Fiqh Encyclopedia, from summaries',
  DAI: "Dar al-Ifta, Egypt",
  MIH: 'Saudi Ministry of Hajj, Ihram guide',
  MMI: 'Saudi Ministry of Hajj, Mina guide',
  IQA: 'islamqa.info, which leans Hanbali',
}
/** What the source initials in these rows stand for. */
export const initialsIn = (list: Row[]): Row[] =>
  Object.entries(SHORT_NAMES)
    .filter(([key]) => list.some((row) => new RegExp(`\\b${key}\\b`).test(row.text)))
    .map(([label, text]) => ({ label, text }))

export const isLong = (d: ShownDua): boolean => d.arabic.join(' ').length > 110

/** Few enough words to stand on a small button. */
export const isShort = (d: Dua): boolean => d.status !== 'checking' && d.arabic.join(' ').length <= 20

const QURAN: Record<string, string> = {
  D08: 'A verse of the Quran', D09: 'A verse of the Quran', D10: 'The first line is from the Quran',
}
export const quranLabel = (id: string): string | null => QURAN[id] ?? null

/** Whose words a companion's dua is, so it is never taken for the Prophet's. */
export function companionLine(d: ShownDua): string {
  const found = /\bcompanions? ([^:]+?)(?: said|:)/.exec(d.source)
  if (!found?.[1]) return 'From a companion, not from the Prophet ﷺ himself.'
  return / and |,/.test(found[1])
    ? `From the companions ${found[1]}, not from the Prophet ﷺ himself.`
    : `From ${found[1]}, a companion, not from the Prophet ﷺ himself.`
}

export const refTitle = (ref: DuaRef): string => ('dua' in ref ? content.duas[ref.dua]?.title ?? '' : 'No set words here')
export const countText = (done: number, total: number): string => `${done} of ${total} done`
/** "2 of 7 circuits", or "2 of 7 done" when there is nothing to name. */
export const unitCount = (label: string, done: number, total: number): string =>
  label && label !== 'done' ? `${done} of ${total} ${label.toLowerCase()}` : countText(done, total)
/** The same with "done" at the end, for longer lines and for announcements. */
export const unitsDone = (label: string, done: number, total: number): string =>
  unitCount(label, done, total).replace(/( done)?$/, ' done')
export const goalText = (text: string, metres?: number): string =>
  metres === undefined ? text : `${text}, ${distance(metres)}`
const distance = (metres: number): string => `${Math.max(0, Math.round(metres))} m`
/** The goal in pieces: "Circuit 6", "the Kaaba stays on your left", "18 m". What is not there is empty. */
export function goalParts(text: string, metres?: number): { lead: string; remark: string; away: string } {
  const [lead = '', ...rest] = text.split(': ')
  return { lead, remark: rest.join(': '), away: metres === undefined ? '' : distance(metres) }
}
export const circuitText = (done: number, total: number): string =>
  done >= total ? `All ${total} circuits done` : `Circuit ${done + 1}`

/** How long a caption stays: at least 6 seconds, or 4 for one page of several. Longer text stays longer. */
export const readingTime = (text: string, pages = 1): number => Math.max(pages > 1 ? 4000 : 6000, 1800 + text.length * 70)

/** Splits a caption into pages that fit, at sentence ends. Only a sentence too long for one page is split between words. */
export function paginate(text: string, fits: (page: string) => boolean): string[] {
  const pages: string[] = []
  let page = ''
  const add = (part: string): boolean => {
    const longer = page ? `${page} ${part}` : part
    if (!fits(longer)) return false
    page = longer
    return true
  }
  for (const sentence of sentences(text)) {
    if (add(sentence)) continue
    if (page) pages.push(page)
    page = ''
    if (add(sentence)) continue
    for (const word of sentence.split(' ')) {
      if (add(word)) continue
      if (page) pages.push(page)
      page = word
    }
  }
  return page ? [...pages, page] : pages
}

/** Where the pilgrim is on the dial. Turn 0 is the Black Stone, lower right as seen from the gate, and tawaf goes anticlockwise. */
export function dialPoint(turn: number, radius: number): { x: number; y: number } {
  const angle = Math.PI / 4 - turn * Math.PI * 2
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
}
