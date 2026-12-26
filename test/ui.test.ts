import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { content, filmDua } from '../src/content/index.ts'
import { timelineOf } from '../src/film/film.ts'
import { FILMS } from '../src/film/shots.ts'
import { JOURNEYS } from '../src/journey/plans.ts'
import { emptySave, enterInBook, markDone } from '../src/state/save.ts'
import { LEFT_OUT, clock, quickRun, spoken, storyOf, tryLabel } from '../src/ui/film-words.ts'
import { foundLine, isFilled, newestPage, pageOf } from '../src/ui/extras-words.ts'
import { isDoubleTap } from '../src/ui/guard.ts'
import {
  FILM_MINUTES, circuitText, companionLine, destination, dialPoint, duaRows, goalParts, goalText, initialsIn, isLong, isShort, lineFor, paginate, sentences, shortTitle, stepRows, tidy, unitCount, unitsDone, withoutSources,
} from '../src/ui/text.ts'

const duas = Object.values(content.duas).flatMap((d) => (d.status === 'checking' ? [] : [d]))
const steps = Object.values(content.steps)
const everyText = [
  ...duas.flatMap((d) => duaRows(d).map((r) => r.text)), ...steps.flatMap((s) => [...stepRows(s).map((r) => r.text), tidy(s.do)]),
  ...Object.values(content.none).flatMap((n) => [tidy(n.says), tidy(n.basis)]),
]

test('internal IDs and notes for the builders never reach the player', () => {
  for (const text of everyText) assert.doesNotMatch(text, /\b[DUH]\d{1,2}\b|see Part|Show it only|shown under "More detail"/, text)
  assert.equal(tidy('D11 is said on the hills, as in U6.'), "“Standing on Safa and on Marwah, facing the Kaaba” is said on the hills, as in “Sa'i between Safa and Marwah”.")
  assert.equal(tidy('Sahih Muslim 1218 and the 10th'), 'Sahih Muslim 1218 and the 10th')
})

test('tidying leaves every other word as it is in content.json', () => {
  const plain = [...duas.map((d) => d.source), ...steps.flatMap((s) => [s.do, s.child, s.way])].filter((t): t is string => !!t && !/\b[DUH]\d{1,2}\b|see Part/.test(t))
  assert.ok(plain.length > 40)
  for (const text of plain) assert.equal(tidy(text), text)
})

test('the main text drops only the sources in brackets', () => {
  assert.equal(withoutSources('Women walk at a normal pace throughout (DAI). Next.'), 'Women walk at a normal pace throughout. Next.')
  assert.equal(withoutSources('A pause (a short one) is fine (Sahih al-Bukhari 1650).'), 'A pause (a short one) is fine.')
})

test('each pilgrim gets the line that suits them', () => {
  const tawaf = content.steps.U3!
  assert.match(lineFor(tawaf, 'sami')!.text, /right shoulder/)
  assert.deepEqual(lineFor(tawaf, 'hana'), lineFor(tawaf, 'nadia'))
  assert.match(lineFor(tawaf, 'hana')!.text, /normal pace/)
  assert.equal(lineFor(content.steps.U5!, 'tariq'), null)
})

test("a companion's words are never presented as the Prophet's", () => {
  const theirs = duas.filter((d) => d.status === 'companion')
  assert.deepEqual(theirs.map((d) => d.id), ['D12', 'D16'])
  assert.equal(companionLine(theirs[0]!), "From Ibn Mas'ud, a companion, not from the Prophet ﷺ himself.")
  assert.equal(companionLine(theirs[1]!), "From Ibn Mas'ud, a companion, not from the Prophet ﷺ himself.")
  assert.equal(companionLine({ ...theirs[1]!, source: "From the companions Ali and Ibn Mas'ud: a book" }), "From the companions Ali and Ibn Mas'ud, not from the Prophet ﷺ himself.")
  assert.equal(companionLine({ ...theirs[0]!, source: 'Unclear' }), 'From a companion, not from the Prophet ﷺ himself.')
})

test('the long duas get the smaller Arabic size, and D13 says that graders differ', () => {
  assert.deepEqual(duas.filter(isLong).map((d) => d.id), ['D03', 'D11', 'D13', 'D16'])
  assert.equal(duaRows(content.duas.D13!)[0]!.label, 'Scholars grade this report differently')
  assert.equal(duaRows(content.duas.D05!)[0]!.label, 'Source')
})

test('source initials are explained when they are used', () => {
  assert.deepEqual(initialsIn([{ label: '', text: 'So it is (KE, IQA).' }]).map((r) => r.label), ['KE', 'IQA'])
  const known = new Set(['KE', 'DAI', 'MIH', 'MMI', 'IQA'])
  for (const text of everyText) for (const word of text.match(/\b[A-Z]{2,}\b/g) ?? []) assert.ok(known.has(word), `${word} is not explained`)
})

test('small wording helpers', () => {
  assert.equal(unitCount('Circuits', 0, 7), '0 of 7 circuits')
  assert.equal(unitsDone('circuits', 2, 7), '2 of 7 circuits done')
  for (const label of ['', 'done']) for (const say of [unitCount, unitsDone]) assert.equal(say(label, 0, 2), '0 of 2 done')
  assert.equal(goalText('Go to the line', 23.6), 'Go to the line, 24 m')
  assert.equal(goalText('Go to the line'), 'Go to the line')
  assert.equal(circuitText(2, 7), 'Circuit 3')
  assert.equal(circuitText(7, 7), 'All 7 circuits done')
  assert.equal(sentences(content.steps.U3!.do).length, 3)
  for (const id of JOURNEYS.hajj) assert.notEqual(destination(id), content.steps[id]!.title === 'Umrah first' ? '' : content.steps[id]!.title)
})

test('the goal in pieces says the same as the whole sentence', () => {
  assert.deepEqual(goalParts('Circuit 6: the Kaaba stays on your left', 17.8), { lead: 'Circuit 6', remark: 'the Kaaba stays on your left', away: '18 m' })
  assert.deepEqual(goalParts('Go to the gate'), { lead: 'Go to the gate', remark: '', away: '' })
  for (const [text, metres] of [['Circuit 6: the Kaaba stays on your left', 18], ['Go to the gate', 6], ['Pick up a small pebble', undefined]] as const) {
    const { lead, remark, away } = goalParts(text, metres)
    assert.equal(lead + (remark && `: ${remark}`) + (away && `, ${away}`), goalText(text, metres))
  }
})

test('only the shortest duas stand on their button in Arabic', () => {
  assert.deepEqual(duas.filter(isShort).map((d) => d.id), ['D01', 'D07', 'D14'])
})

test('the dial starts at the lower right and runs anticlockwise', () => {
  const start = dialPoint(0, 10)
  const early = dialPoint(0.1, 10)
  assert.ok(start.x > 0 && start.y > 0)
  assert.ok(early.x > start.x && early.y < start.y, 'up the right side first')
  assert.ok(dialPoint(0.75, 10).x < 0 && dialPoint(0.75, 10).y > 0, 'Yemeni Corner at the lower left')
})

test('the interface keeps to its limits: no Three.js, innerHTML, storage or requests', () => {
  const folder = new URL('../src/ui/', import.meta.url)
  for (const name of readdirSync(folder).filter((f) => f.endsWith('.ts'))) {
    const code = readFileSync(new URL(name, folder), 'utf8')
    assert.doesNotMatch(code, /from 'three'|\.(?:innerHTML|outerHTML)|insertAdjacentHTML|localStorage|fetch\(|https?:\/\/(?!www\.w3\.org)|[{ ]style:/, name)
  }
})

test('long captions are split at sentence ends, and lose no words', () => {
  const fits = (page: string): boolean => page.length <= 40
  assert.deepEqual(paginate('One short line. Another short one. A third sentence here.', fits), ['One short line. Another short one.', 'A third sentence here.'])
  const note = content.steps.U3!.note!
  const pages = paginate(note, fits)
  assert.ok(pages.every(fits))
  assert.equal(pages.join(' '), note)
  assert.deepEqual(paginate('Unbreakablewordlongerthanthefortycharacters it is', fits), ['Unbreakablewordlongerthanthefortycharacters', 'it is'])
})

test('only a second tap at once and in the same place is a double tap', () => {
  const first = { time: 1000, x: 50, y: 50 }
  assert.equal(isDoubleTap(null, first), false)
  assert.equal(isDoubleTap(first, { ...first, time: 1200 }), true)
  assert.equal(isDoubleTap(first, { ...first, time: 1002 }), false, 'a label passing its click on')
  assert.equal(isDoubleTap(first, { ...first, time: 1400 }), false, 'a slow second press')
  assert.equal(isDoubleTap(first, { time: 1200, x: 120, y: 50 }), false, 'another button')
})

const films = (['umrah', 'hajj'] as const).map((journey) => ({ journey, line: timelineOf(FILMS[journey]) }))

test('the films last about as long as the start screen says', () => {
  for (const { line } of films) assert.equal(Math.round(line.seconds / 60), FILM_MINUTES)
  assert.deepEqual([clock(0), clock(9.9), clock(98.4), clock(600)], ['0:00', '0:09', '1:38', '10:00'])
})

test('a screen reader hears each dua of a film in full, and a run of quick shots once', () => {
  for (const { line } of films) {
    for (const cut of line.cuts) {
      const text = spoken(line, cut)
      if (cut.words.dua) for (const part of [filmDua(cut.words.dua).title, filmDua(cut.words.dua).say, filmDua(cut.words.dua).meaning]) assert.ok(text.includes(part), cut.shot.id)
      assert.equal(/Part of the words/.test(text), cut.words.dua === 'D11', cut.shot.id)
      assert.doesNotMatch(text, /undefined|null|\.\./, cut.shot.id)
    }
  }
  const { line } = films[0]!
  const runs = new Set(line.cuts.map((cut) => quickRun(line, cut)).filter((run) => run !== null))
  assert.ok(runs.size > 0)
  for (const run of runs) assert.match(run, /^(Circuits|Lengths) \d to \d\.$/)
})

test('the film in words has every step, caption and dua of the film, and no notes about filming', () => {
  for (const { journey, line } of films) {
    const story = storyOf(line)
    const parts = story.flatMap((s) => s.parts)
    assert.deepEqual(story.map((s) => s.stepId), line.steps.map((s) => s.stepId), journey)
    for (const { shot } of line.cuts) {
      if (shot.dua) assert.ok(parts.some((p) => 'dua' in p && p.dua === shot.dua), shot.id)
      if (shot.say) assert.equal(parts.some((p) => 'say' in p && p.say === shot.say), !/The film moves quickly/.test(shot.say), shot.id)
    }
    for (const part of parts) if ('dua' in part) assert.notEqual(content.duas[part.dua]!.status, 'checking')
  }
  assert.ok(storyOf(films[0]!.line).find((s) => s.stepId === 'U3')!.parts.some((p) => 'count' in p && p.count === 'Seven circuits.'))
})

test('after a film, every line of what it left out opens a step of that journey', () => {
  for (const { journey } of films) for (const [text, stepId] of LEFT_OUT[journey]) assert.ok(JOURNEYS[journey].includes(stepId), text)
  assert.equal(tryLabel('H0'), 'Try Umrah yourself')
  assert.equal(tryLabel('U3'), 'Try this step yourself')
  for (const id of JOURNEYS.hajj) assert.ok(shortTitle(id).length > 0 && shortTitle(id).length <= 20, id)
  const card = readFileSync(new URL('../src/ui/film-end.ts', import.meta.url), 'utf8').replace(/\/\/.*/g, '')
  assert.doesNotMatch(card, /\b(?:completed?|accepted|congratulations)\b/i)
  assert.match(card, /NOT_REVIEWED.*ASK_SCHOLAR/)
})

test('the travel book fills a page once a step is learned in either journey, and holds what was found there', () => {
  const steps = JOURNEYS.hajj.filter((id) => id !== 'H0')
  assert.equal(newestPage(emptySave(), steps), null)
  let save = markDone(markDone(emptySave(), 'hajj', 'U1', JOURNEYS.hajj), 'hajj', 'U2', JOURNEYS.hajj)
  save = enterInBook(enterInBook(enterInBook(save, 'seen', 'L1'), 'met', 'P1'), 'met', 'P10')
  assert.deepEqual([isFilled(save, 'U1'), isFilled(save, 'U3')], [true, false])
  assert.equal(newestPage({ ...save, last: 'hajj' }, steps), 'U2')
  assert.equal(newestPage({ ...save, last: 'umrah' }, steps), 'U2', 'found in the other journey')
  assert.deepEqual(pageOf(save, 'U1'), { found: [content.places.L1], met: ['You helped Farida.'] })
  assert.deepEqual(pageOf(save, 'H7').met, ['You met Noor and Kamal.'])
  assert.deepEqual(pageOf(emptySave(), 'U1'), { found: [], met: [] })
})

test('what is new in the travel book is told in one line, or not at all', () => {
  assert.equal(foundLine([]), null)
  assert.equal(foundLine(['L1']), 'New in your travel book: The washing place.')
  assert.equal(foundLine(['P1', 'L1']), 'New in your travel book: The washing place, and you helped Farida.')
  assert.equal(foundLine(['P5']), 'New in your travel book: you met Farida.')
})
