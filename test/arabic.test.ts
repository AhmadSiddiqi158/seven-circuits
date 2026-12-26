// Every Arabic letter that is spoken carries its vowel mark, and pauses are shown the right way.
import test from 'node:test'
import assert from 'node:assert/strict'
import { content } from '../src/content/index.ts'

const SHORT = /[\u064B-\u0650\u0652]/, SHADDA = '\u0651'
type Letter = { letter: string; marks: string }

/** The letters in a word that should have a mark and do not. */
function bare(word: string): string[] {
  const letters: Letter[] = [...word.matchAll(/([\u0621-\u064A\u0671])([\u064B-\u0652\u0670]*)/g)].map((m) => ({ letter: m[1]!, marks: m[2]! }))
  return letters.filter(({ letter, marks }, i) => {
    const before = letters[i - 1], after = letters[i + 1]
    if (SHORT.test(marks)) return false
    if ('اآىٱ'.includes(letter)) return false                                              // long vowels and silent alifs
    if (letter === 'و' && before?.marks.includes('\u064F')) return false                    // long u
    if (letter === 'ي' && before?.marks.includes('\u0650')) return false                    // long i
    if (letter === 'ل' && marks === '' && after?.marks.includes(SHADDA)) return false       // "al-" joined to the next letter
    return true
  }).map(({ letter }) => letter)
}
const shown = Object.values(content.duas).filter((d) => d.status !== 'checking')
const isQuran = (id: string, line: number): boolean => id === 'D08' || id === 'D09' || (id === 'D10' && line === 0)

test('the check itself notices one missing mark', () => {
  assert.deepEqual(bare('اللَّهُ'), [])
  assert.deepEqual(bare('اغفر'), ['غ', 'ف', 'ر'])
  assert.deepEqual(bare('أَكْبَر'), ['ر'])
})
test('every spoken letter in every dua has its vowel mark', () => {
  for (const { id, arabic } of shown) {
    assert.ok(arabic.length > 0, id)
    for (const word of arabic.join(' ').match(/[\u0621-\u0652\u0670\u0671]+/g)!) assert.deepEqual(bare(word), [], `${id}: ${word}`)
  }
})
test('Quran text has no added commas, and the long duas have them', () => {
  for (const { id, arabic } of shown) arabic.forEach((line, i) => { if (isQuran(id, i)) assert.doesNotMatch(line, /،/, id) })
  for (const id of ['D03', 'D11', 'D12', 'D13', 'D15', 'D16', 'D17']) {
    const dua = shown.find((d) => d.id === id)!
    const pauses = dua.arabic.join(' ').split('،').length
    assert.equal(dua.say.split(',').length, pauses, `${id}: the transliteration pauses in the same places`)
  }
})
