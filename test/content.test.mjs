import test from 'node:test'
import assert from 'node:assert/strict'
import { CAPTIONS } from '../src/journey/text.ts'
import { FILMS } from '../src/film/shots.ts'
import { LEFT_OUT } from '../src/ui/film-words.ts'
import { readFileSync } from 'node:fs'
import { buildContent, jsonPath, serialise } from '../scripts/build-content.mjs'

const content = buildContent()

test('content.json is up to date with docs/content.md', () => {
  assert.equal(readFileSync(jsonPath, 'utf8'), serialise(content), 'run: npm run content')
})

test('every step exists and points at real duas', () => {
  const expected = ['U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'H0', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'H8', 'H9']
  assert.deepEqual(Object.keys(content.steps), expected)
  for (const step of Object.values(content.steps)) {
    for (const key of ['place', 'do', 'child', 'way', 'level']) assert.ok(step[key], `${step.id} needs ${key}`)
    for (const id of step.duas) assert.ok(content.duas[id], `${step.id} uses missing ${id}`)
    if (step.none) assert.ok(content.none[step.none], `${step.id}: no row for "${step.none}"`)
    if (step.duas.length === 0 && step.id !== 'H0') assert.ok(step.none, `${step.id} must say why it has no dua`)
    assert.ok(step.do.split(/[.!?](?:\s|$)/).filter(Boolean).length <= 4, `${step.id} main text is too long`)
  }
})

test('shown duas are complete, and unchecked ones carry no text', () => {
  assert.equal(Object.keys(content.duas).length, 17)
  assert.match(content.duas.D03.stops, /Jamrat al-Aqabah/)
  for (const dua of Object.values(content.duas)) {
    if (dua.status === 'checking') { assert.equal(dua.arabic, undefined); continue }
    assert.ok(dua.arabic.length > 0 && dua.say && dua.meaning && dua.source, `${dua.id} is incomplete`)
    for (const line of dua.arabic) assert.match(line, /^[\u0600-\u06FF\s]+$/, `${dua.id} has non-Arabic characters`)
  }
})

test('nothing the player reads uses the researcher\'s voice or our own dua numbers', () => {
  const shown = JSON.stringify(content, (key, value) => (key === 'id' || key === 'dua' || key === 'duas' && Array.isArray(value) ? undefined : value))
  const texts = shown.match(/"(?:[^"\\]|\\.)*"/g).filter((t) => t.includes(' '))
  for (const text of texts) assert.doesNotMatch(text, /\bD[01][0-9]\b|\bI (read|found|did|searched)\b/, text.slice(0, 120))
})

test('what could affect someone\'s Hajj is in the step itself, not only in a note', () => {
  const { steps, duas } = content
  assert.match(steps.H2.do, /inside Arafat's marked boundaries/)
  for (const id of ['H4', 'H8']) assert.match(steps[id].do, /into the basin.*If one misses/)
  assert.match(steps.H7.do, /aim for the 12th/)
  assert.match(steps.H3.women, /after the middle of it/)
  assert.match(steps.U1.men, /Sandals that leave the ankles uncovered/)
  assert.match(duas.D04.title, /schools differ/)
  const said = JSON.stringify([CAPTIONS, FILMS])
  for (const words of [/must fall into the basin/, /outside its boundaries does not count/, /before dawn on the 10th/, /after the middle of the night/, /marriage contract/, /Part of the Hijr/, /aim for the 12th/, /misses the basin|If one misses/]) assert.match(said, words)
  // Wherever the end of the talbiyah is told, the difference between the schools is too.
  for (const line of [said, JSON.stringify(LEFT_OUT)].join().match(/[^."']*\btalbiyah (here|stops)[^."']*/g)) assert.match(line, /most schools/i)
  assert.doesNotMatch(said + JSON.stringify(content), /it is part of the House|may leave during the night/)
})
