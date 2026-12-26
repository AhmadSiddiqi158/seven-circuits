import test from 'node:test'
import assert from 'node:assert/strict'
import { buildContent } from '../scripts/build-content.mjs'
import { JOURNEYS, PLANS, RETURN_DUA, actsFor } from '../src/journey/plans.ts'
import { currentSpot, duaSpot, riteFor, throwStatus } from '../src/rites/index.ts'
import { emptySave, isFinished, markDone, markPlace, parseSave, repair } from '../src/state/save.ts'
import type { Act, PlaceMap, RiteEvent, RiteSignal, RiteState } from '../src/types.ts'

const content = buildContent()
const map: PlaceMap = {
  id: 'haram', bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 }, spawn: { x: 0, z: 30, heading: 0 }, colliders: [],
  zones: { safa: { x: -40, z: 0, r: 4 }, marwah: { x: 40, z: 0, r: 4 }, green: { x: 0, z: 0, r: 5 } },
  circuit: { centre: { x: 0, z: 0 }, startAngle: 0.5, marks: { yemeni: Math.PI * 1.5 } }, paths: {},
}
function play(act: Act, events: (s: RiteState) => RiteEvent, done = 0) {
  const rite = riteFor(act.rite)
  let state = rite.start(act.rite, map, done)
  const signals: RiteSignal[] = []
  for (let i = 0; i < 200 && !state.complete; i++) {
    const r = rite.update(state, events(state))
    state = r.state
    signals.push(...r.signals)
  }
  return { state, signals }
}
const cues = (signals: RiteSignal[]) => signals.flatMap((s) => (s.type === 'cue' ? [s.id] : []))

test('every step finishes with "do this step for me", showing every dua and none-note it lists', () => {
  for (const stepId of new Set([...JOURNEYS.umrah, ...JOURNEYS.hajj])) {
    if (stepId === 'H0') continue
    const step = content.steps[stepId]
    const shown = new Set<string>()
    for (const act of actsFor(stepId, '13')) {
      const { state, signals } = play(act, () => ({ type: 'auto' }))
      assert.ok(state.complete, `${stepId}/${act.id}`)
      assert.equal(state.done, state.total)
      const fired = cues(signals)
      if (fired.includes('start') === false) fired.push('start') // the controller sends it for visits
      for (const c of act.cues) {
        assert.ok(fired.includes(c.at), `${stepId}/${act.id}: cue ${c.at} never fires`)
        if ('dua' in c.show) { assert.ok(content.duas[c.show.dua]); shown.add(c.show.dua) }
        else { assert.ok(content.none[c.show.none], c.show.none); shown.add(c.show.none) }
      }
    }
    // D04 is optional and belongs under More detail; D17 is on the completion screen.
    for (const id of step.duas) if (id !== 'D04' && id !== RETURN_DUA) assert.ok(shown.has(id), `${stepId} never shows ${id}`)
    if (step.none) assert.ok(shown.has(step.none), `${stepId} never shows "${step.none}"`)
    for (const id of shown) assert.ok(step.duas.includes(id) || content.none[id], `${stepId} shows ${id}, which content.md does not list`)
  }
})

test('counts match content.md', () => {
  const total = (id: string, act: string) => riteFor(PLANS[id]!.acts.find((a) => a.id === act)!.rite).start(PLANS[id]!.acts.find((a) => a.id === act)!.rite, map).total
  assert.match(content.steps.U3.count, /^7 circuits/); assert.equal(total('U3', 'tawaf'), 7)
  assert.match(content.steps.U4.count, /^2 /); assert.equal(total('U4', 'prayer'), 2)
  assert.match(content.steps.U6.count, /^7 lengths/); assert.equal(total('U6', 'sai'), 7)
  assert.match(content.steps.H3.count, /^7 pebbles/); assert.equal(total('H3', 'pebbles'), 7)
  assert.match(content.steps.H4.count, /^7 pebbles/); assert.equal(total('H4', 'aqabah'), 7)
  assert.match(content.steps.H8.count, /21 a day; 49 .* 70/); assert.equal(total('H8', 'day11'), 21)
  const pebbles = (leave: '12' | '13') => ['H4', 'H8'].flatMap((id) => actsFor(id, leave)).filter((a) => a.place === 'jamarat')
    .reduce((n, a) => n + riteFor(a.rite).start(a.rite, map).total, 0)
  assert.equal(pebbles('12'), 49)
  assert.equal(pebbles('13'), 70)
})

test('tawaf by walking: must begin at the line, then seven full circuits', () => {
  const act = PLANS.U3!.acts[0]!
  const rite = riteFor(act.rite)
  const at = (a: number) => ({ x: Math.cos(a) * 20, z: -Math.sin(a) * 20 })
  let s = rite.start(act.rite, map)
  const send = (e: RiteEvent) => { const r = rite.update(s, e); s = r.state; return r.signals }
  send({ type: 'moved', at: at(2.5) })
  assert.deepEqual(send({ type: 'acted', zone: 'start' }), [{ type: 'hint', id: 'startAtLine' }])
  send({ type: 'moved', at: at(0.7) })
  assert.deepEqual(send({ type: 'acted', zone: 'start' }), [{ type: 'hint', id: 'stepBackToLine' }])
  send({ type: 'moved', at: at(0.45) })
  assert.deepEqual(cues(send({ type: 'acted', zone: 'start' })), ['start'])
  const all: RiteSignal[] = []
  for (let a = 0.45; a < 0.55 + Math.PI * 14; a += 0.05) all.push(...send({ type: 'moved', at: at(a) }))
  assert.ok(s.complete)
  assert.equal(cues(all).filter((c) => c === 'mark:yemeni').length, 7)
  assert.equal(cues(all).filter((c) => c === 'unit').length, 7)
})

test('walking tawaf the wrong way hints once and counts nothing', () => {
  const act = PLANS.U3!.acts[0]!
  const rite = riteFor(act.rite)
  let s = rite.start(act.rite, map)
  const hints: string[] = []
  const send = (e: RiteEvent) => { const r = rite.update(s, e); s = r.state; for (const g of r.signals) if (g.type === 'hint') hints.push(g.id) }
  const at = (a: number) => ({ x: Math.cos(a) * 20, z: -Math.sin(a) * 20 })
  send({ type: 'moved', at: at(0.5) }); send({ type: 'acted', zone: 'start' })
  for (let a = 0.5; a > -12; a -= 0.05) send({ type: 'moved', at: at(a) })
  assert.equal(s.done, 0)
  assert.deepEqual(hints, ['wrongWay'])
})

test("sa'i by walking: Marwah first gives a hint, seven lengths end at Marwah", () => {
  const act = PLANS.U6!.acts[0]!
  const rite = riteFor(act.rite)
  let s = rite.start(act.rite, map)
  const all: RiteSignal[] = []
  const go = (x: number) => { const r = rite.update(s, { type: 'moved', at: { x, z: 0 } }); s = r.state; all.push(...r.signals) }
  go(40); go(41)
  assert.deepEqual(all, [{ type: 'hint', id: 'beginAtSafa' }])
  go(-40)
  for (let n = 1; n <= 7; n++) { go(0); go(n % 2 ? 40 : -40); assert.equal(s.done, n) }
  assert.ok(s.complete)
})

test('stoning needs the right order and the dua before the next pillar', () => {
  const act = actsFor('H8', '12')[0]!
  const rite = riteFor(act.rite)
  let s = rite.start(act.rite, map)
  const send = (e: RiteEvent) => { const r = rite.update(s, e); s = r.state; return r.signals }
  const hintOf = (g: RiteSignal[]) => g.flatMap((x) => (x.type === 'hint' ? [x.id] : []))
  assert.deepEqual(hintOf(send({ type: 'hit', pillar: 'aqabah' })), ['pillarOrder'])
  assert.deepEqual(hintOf(send({ type: 'hit', pillar: 'missed' })), ['missed'])
  for (let i = 0; i < 7; i++) send({ type: 'hit', pillar: 'small' })
  assert.deepEqual(throwStatus(s), { pillar: 'middle', thrown: 0, of: 7, duaDue: true })
  assert.deepEqual(hintOf(send({ type: 'hit', pillar: 'middle' })), ['duaFirst'])
  assert.equal(s.done, 7)
  send({ type: 'acted', zone: duaSpot('small') })
  for (let i = 0; i < 7; i++) send({ type: 'hit', pillar: 'middle' })
  send({ type: 'acted', zone: duaSpot('middle') })
  for (let i = 0; i < 7; i++) send({ type: 'hit', pillar: 'aqabah' })
  assert.ok(s.complete)
  assert.equal(s.done, 21)
})

test('visits go in order, resume part-way, and pebbles cannot be picked up twice', () => {
  const mina = PLANS.H1!.acts[2]!
  const rite = riteFor(mina.rite)
  const s = rite.start(mina.rite, map, 4)
  assert.equal(currentSpot(s)?.action, 'Sleep in Mina')
  assert.deepEqual(rite.update(s, { type: 'acted', zone: 'prayer' }).signals, [{ type: 'hint', id: 'notHere' }])
  const pebbles = PLANS.H3!.acts[1]!
  const collect = riteFor(pebbles.rite)
  let c = collect.start(pebbles.rite, map)
  c = collect.update(c, { type: 'acted', zone: 'pebble1' }).state
  c = collect.update(c, { type: 'acted', zone: 'pebble1' }).state
  assert.equal(c.done, 1)
  assert.deepEqual(collect.update(c, { type: 'acted', zone: 'stone1' }).signals, [{ type: 'hint', id: 'tooBig' }])
})

test('saved progress survives damage and moves on step by step', () => {
  assert.deepEqual(parseSave(null).save, emptySave())
  assert.equal(parseSave('{oops').status, 'unreadable')
  assert.equal(parseSave('[]').status, 'unreadable')
  assert.equal(parseSave('{"version":9}').status, 'newer')
  const odd = parseSave('{"version":1,"pilgrim":"x","journeys":{"umrah":{"done":[1,"U1","U1"],"current":5}},"settings":{"motion":"?"}}').save
  assert.deepEqual(odd.journeys.umrah, { current: null, done: ['U1'] })
  assert.equal(odd.pilgrim, null)
  let save = emptySave()
  for (const id of JOURNEYS.umrah) save = markDone(save, 'umrah', id, JOURNEYS.umrah)
  assert.ok(isFinished(save, 'umrah', JOURNEYS.umrah))
  assert.equal(isFinished(save, 'hajj', JOURNEYS.hajj), false)
  assert.equal(markDone(save, 'umrah', 'U2', JOURNEYS.umrah).journeys.umrah.current, null)
  assert.deepEqual(parseSave(JSON.stringify(save)).save, save)
})

test('a save with unknown steps is repaired, so the journey can go on', () => {
  const orders = { umrah: ['U1', 'U2', 'U3'], hajj: ['H1'] }
  const save = emptySave()
  save.journeys.umrah = { current: 'U9', done: ['U1', 'X'], places: { X: { actId: 'a', units: 1 } } }
  const fixed = repair(save, orders)
  assert.deepEqual(fixed.journeys.umrah, { current: 'U2', done: ['U1'] })
  assert.deepEqual(fixed.journeys.hajj, { current: null, done: [] })
})

test('each step keeps its own place until it is done', () => {
  const order = ['H1', 'H2', 'H3'], spot = { actId: 'stand', units: 2 }
  let save = markDone(emptySave(), 'hajj', 'H1', order)
  save = markPlace(save, 'hajj', 'H2', spot)
  assert.deepEqual(parseSave(JSON.stringify(save)).save.journeys.hajj.places, { H2: spot })
  save = markPlace(save, 'hajj', 'H1', { actId: 'dress', units: 1 })   // replaying a finished step
  save = markDone(save, 'hajj', 'H1', order)
  assert.deepEqual(save.journeys.hajj, { current: 'H2', done: ['H1'], places: { H2: spot } })
  assert.equal(markDone(save, 'hajj', 'H2', order).journeys.hajj.places, undefined)
  assert.equal(markPlace(save, 'hajj', 'H2').journeys.hajj.places, undefined)
})
