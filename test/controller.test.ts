import test from 'node:test'
import assert from 'node:assert/strict'
import { createController, type ControllerOptions, type Stage } from '../src/journey/controller.ts'
import { CAPTIONS, QUESTIONS } from '../src/journey/text.ts'
import { JOURNEYS, PLANS } from '../src/journey/plans.ts'
import type { DuaRef, Hud, PilgrimId, PlaceMap, Vec2, Zone } from '../src/types.ts'

const spots = ['wash', 'clothes', 'prayer', 'road', 'gate', 'view', 'start', 'maqam', 'zamzam', 'safa', 'marwah', 'green', 'barber', 'tent',
  'office', 'food1', 'food2', 'food3', 'boundary', 'stand', 'leave', 'rest', 'mashar', 'small', 'middle', 'aqabah', 'smallDua', 'middleDua',
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `pebble${n}`), 'stone1']
const zones: Record<string, Zone> = Object.fromEntries(spots.map((name, i) => [name, { x: 100 + i * 20, z: 0, r: 3, label: name }]))
zones.start = { x: 10, z: 0, r: 3, label: 'the Black Stone line' }
const map: PlaceMap = {
  id: 'haram', bounds: { minX: -999, maxX: 999, minZ: -999, maxZ: 999 }, spawn: { x: 0, z: 50, heading: 0 }, colliders: [], zones, paths: {},
  circuit: { centre: { x: 0, z: 0 }, startAngle: 0, marks: { yemeni: 4.9 }, ring: { x: 0, z: 0, rx: 10, rz: 10 } },
  pillars: { small: { x: 0, z: 0, height: 5, length: 8 }, middle: { x: 0, z: 0, height: 5, length: 8 }, aqabah: { x: 0, z: 0, height: 5, length: 8 } },
}

function setup(stepId: string, pilgrim: PilgrimId = 'nadia', leave: '12' | '13' = '13', answer?: (right: string | null, choices: string[]) => string,
  more: { resume?: { actId: string; units: number }; stage?: Partial<Stage>; extras?: ControllerOptions['extras'] } = {}) {
  const log: string[] = []
  let label: string | null = null
  const hud = {
    setGoal() {}, setGoalArrow() {}, setProgress() {}, setDial() {}, setAction: (l: string | null) => { label = l }, setGroup() {},
    setTalbiyah() {}, announce: (t: string) => { log.push(`announce:${t}`) }, setExtras: (list: readonly { id: string }[]) => { if (list.length) log.push(`also:${list.map((e) => e.id)}`) }, hideStrip() {}, on: () => () => {}, setVisible() {}, dispose() {},
    showDua: async (ref: DuaRef, mode: string): Promise<void> => { log.push(`${mode}:${'dua' in ref ? ref.dua : ref.none}`) },
    hint: (t: string) => { log.push(`hint:${t}`) }, say: (t: string) => { log.push(`say:${t}`) },
  } satisfies Hud
  const stage: Stage = {
    walks: true,
    loadMap: async () => map, enterAct: async (act) => { log.push(`act:${act.id}`) }, perform: async () => {}, throwAt: async () => {}, taken() {},
    ask: async (q) => { log.push(`ask:${q.title}`); if (q.text) log.push(`text:${q.text}`); const ids = q.choices.map((c) => c.id); return answer?.(q.right, ids) ?? q.right ?? (ids.includes(leave) ? leave : ids[0]!) },
  }
  let done = false
  let saved = { actId: '', units: -1 }
  const errors: unknown[] = []
  const c = createController({
    stepId, pilgrim, leaveMinaOn: '12', stage: { ...stage, ...more.stage }, hud, ...(more.resume ? { resume: more.resume } : {}), ...(more.extras ? { extras: more.extras } : {}),
    onProgress: (actId, units) => { saved = { actId, units } }, onError: (e) => { errors.push(e) }, onLeaveChoice: (d) => { log.push(`leave:${d}`) }, onDone: () => { done = true },
  })
  return { c, log, hud, errors, saved: () => saved, isDone: () => done, label: () => label }
}
const settle = async () => { for (let i = 0; i < 40; i++) await Promise.resolve() }
const steps = JOURNEYS.hajj.filter((id) => id !== 'H0')

test('every step can be finished with "do this step for me"', async () => {
  for (const id of steps) {
    const { c, log, isDone } = setup(id)
    await c.start(); await settle()
    for (let i = 0; i < 200 && !isDone(); i++) { if (c.ready) assert.ok(c.nextLabel()); await c.doNext(); await settle() }
    assert.ok(isDone(), `${id} never ended`)
    assert.ok(!log.some((l) => l.startsWith('hint:')), `${id} gave a hint`)
    const acts = log.filter((l) => l.startsWith('act:')).length
    assert.equal(acts, PLANS[id]!.acts.length, id)
  }
})

test('every step can be finished by walking to the goal and pressing the button', async () => {
  for (const id of steps) for (const pilgrim of ['tariq', 'hana'] as const) {
    const { c, isDone, label } = setup(id, pilgrim)
    await c.start(); await settle()
    let angle = -0.1
    for (let i = 0; i < 4000 && !isDone(); i++) {
      if (!c.ready) { await settle(); continue }
      const kind = c.current.rite.kind
      if (kind === 'circuits' && !label()) { angle += 0.05; c.send({ type: 'moved', at: { x: Math.cos(angle) * 10, z: -Math.sin(angle) * 10 } }) }
      else if (kind === 'circuits') { c.send({ type: 'moved', at: c.state.done || angle > 0 ? pos(angle) : pos(-0.05) }); await c.act() }
      else { const t = c.target(); if (t) c.send({ type: 'moved', at: t }); await c.act() }
      await settle()
    }
    assert.ok(isDone(), `${id} as ${pilgrim} stopped at ${c.state?.done} of ${c.state?.total}`)
  }
})
const pos = (a: number): Vec2 => ({ x: Math.cos(a) * 10, z: -Math.sin(a) * 10 })

test('leaving on the 12th skips the 13th, staying plays it', async () => {
  for (const leave of ['12', '13'] as const) {
    const { c, log, isDone } = setup('H8', 'nadia', leave)
    await c.start(); await settle()
    for (let i = 0; i < 120 && !isDone(); i++) { await c.doNext(); await settle() }
    assert.ok(log.includes(`leave:${leave}`))
    assert.equal(log.includes('act:day13'), leave === '13')
  }
})

test('a dua opens in full the first time and as a strip after that', async () => {
  const { c, log } = setup('U3')
  await c.start(); await settle()
  for (let i = 0; i < 7; i++) { await c.doNext(); await settle() }
  assert.equal(log.filter((l) => l === 'full:D07').length, 1)
  assert.equal(log.filter((l) => l === 'strip:D07').length, 7)
  assert.equal(log.filter((l) => l === 'full:D08').length, 1)
})

test('a wrong answer explains and asks again; men and women get their own guidance', async () => {
  let first = true
  const { c, log } = setup('U3', 'tariq', '12', (right, ids) => { if (first) { first = false; return ids.find((x) => x !== right)! } return right! })
  await c.start(); await settle()
  assert.equal(log.filter((l) => l.startsWith('ask:')).length, 2)
  assert.ok(log.some((l) => l.startsWith('text:Not this side')))
  assert.ok(log.some((l) => l.includes('bare the right shoulder')))
  const woman = setup('U3', 'nadia')
  await woman.c.start(); await settle()
  assert.ok(!woman.log.some((l) => l.includes('bare the right shoulder')))
})

test('captions and questions belong to real acts', () => {
  const keys = Object.values(PLANS).flatMap((p) => p.acts.map((a) => `${p.stepId}/${a.id}`))
  for (const k of [...Object.keys(CAPTIONS), ...Object.keys(QUESTIONS)]) assert.ok(keys.includes(k), k)
})

test('a step stopped anywhere, even right after its last unit, can be finished later', async () => {
  for (const id of steps) for (const act of PLANS[id]!.acts) {
    const spec = act.rite
    const total = spec.kind === 'throws' ? spec.order.reduce((n, p) => n + p.count, 0) : spec.kind === 'visit' ? spec.spots.reduce((n, p) => n + p.times, 0) : spec.total
    for (const units of new Set([0, 1, 7, 14, total - 1, total])) {
      if (units > total) continue
      const { c, isDone } = setup(id, 'nadia', '13', undefined, { resume: { actId: act.id, units } })
      await c.start(); await settle()
      for (let i = 0; i < 200 && !isDone(); i++) {
        if (c.ready) assert.ok(c.state.done <= c.state.total, `${id}/${act.id} counted ${c.state.done} of ${c.state.total}`)
        await c.doNext(); await settle()
      }
      assert.ok(isDone(), `${id}/${act.id} got stuck after resuming at ${units} of ${total}`)
    }
  }
})

test('the place to resume from is reported as the step goes on', async () => {
  const { c, saved } = setup('H8')
  await c.start(); await settle()
  for (let i = 0; i < 8; i++) { await c.doNext(); await settle() }
  assert.deepEqual(saved(), { actId: 'day11', units: 7 })
})

test("coming back to sa'i starts at the hill last reached, not one length ahead", async () => {
  for (const [units, hill] of [[1, 'marwah'], [2, 'safa'], [6, 'safa']] as const) {
    let from: Zone | undefined
    const { c } = setup('U6', 'nadia', '13', undefined, { resume: { actId: 'sai', units }, stage: { enterAct: async (_a, _m, _moved, at) => { from = at } } })
    await c.start(); await settle()
    assert.equal(from, zones[hill])
    c.send({ type: 'moved', at: from! })
    assert.equal(c.state.done, units)
  }
})

test('coming back between two pillars still asks for the dua', async () => {
  const { c, log } = setup('H8', 'nadia', '13', undefined, { resume: { actId: 'day11', units: 7 } })
  await c.start(); await settle()
  assert.equal(c.state.target, 'smallDua')
  await c.doNext(); await settle()
  assert.ok(log.some((l) => l.startsWith('full:') || l.startsWith('strip:')))
  assert.equal(c.state.done, 7)
})

test('a place that does not load is reported, and nothing is lost', async () => {
  let broken = true
  const stage: Partial<Stage> = { enterAct: async (act) => { if (broken && act.id === 'sai') throw new Error('offline') } }
  const { c, errors, saved } = setup('H7', 'nadia', '13', undefined, { stage })
  await c.start(); await settle()
  for (let i = 0; i < 20 && errors.length === 0; i++) { await c.doNext(); await settle() }
  assert.equal(errors.length, 1)
  assert.deepEqual(saved(), { actId: 'sai', units: 0 })
})

test('a place is saved only after its dua is closed, so an unread dua comes back', async () => {
  const { c, saved, hud } = setup('U3')
  await c.start(); await settle()
  let close = (): void => {}
  hud.showDua = () => new Promise<void>((done) => { close = done })
  await c.doNext(); await settle()
  assert.equal(c.state.done, 1)
  assert.equal(saved().units, 0)
  for (let i = 0; i < 6; i++) { close(); await settle() }
  assert.equal(saved().units, 1)
})

test('"do this step for me" shows the repeated duas every time, as walking does', async () => {
  for (const [stepId, dua] of [['U3', 'D08'], ['U6', 'D12']] as const) {
    const { c, log, isDone } = setup(stepId)
    await c.start(); await settle()
    for (let i = 0; i < 40 && !isDone(); i++) { await c.doNext(); await settle() }
    assert.equal(log.filter((l) => l.endsWith(`:${dua}`)).length, 7, dua)
  }
})

test('a damaged count starts the act again instead of skipping it', async () => {
  const { c } = setup('U3', 'nadia', '13', undefined, { resume: { actId: 'tawaf', units: 999 } })
  await c.start(); await settle()
  assert.equal(c.state.done, 0)
})

test('an extra gets the button only where the step has nothing to do, and never during tawaf', async () => {
  const opened: string[] = []
  const extras = { known: () => false, open: async (id: string) => { opened.push(id) } }
  const { c, label, log } = setup('U2', 'nadia', '13', undefined, { extras })
  await c.start(); await settle()
  c.send({ type: 'moved', at: { x: 9.5, z: 35 } }); await settle()
  for (let i = 0; i < 8; i++) c.send({ type: 'moved', at: { x: 9.5, z: 35 } })
  assert.equal(label(), 'Talk to Kamal and Noor')
  await c.act(); await settle()
  assert.deepEqual(opened, ['P2'])
  assert.equal(c.state.done, 0)
  assert.equal(log.filter((l) => l === 'announce:Kamal and Noor are here.').length, 1)

  const tawaf = setup('H7', 'nadia', '13', undefined, { extras })
  await tawaf.c.start(); await settle()
  const near = () => { for (let i = 0; i < 8; i++) tawaf.c.send({ type: 'moved', at: { x: 9.5, z: 35 } }); return tawaf.label() }
  assert.equal(near(), 'Talk to Noor and Kamal')
  tawaf.c.send({ type: 'moved', at: { x: 10, z: 0 } }); await tawaf.c.act(); await settle()
  assert.equal(near(), null)
})

test('in words, extras are listed until worship begins', async () => {
  const { c, log } = setup('U6', 'nadia', '13', undefined, { stage: { walks: false }, extras: { known: () => false, open: async () => {} } })
  await c.start(); await settle()
  assert.ok(log.includes('also:P4,L5'))
  log.length = 0
  await c.doNext(); await settle()
  assert.ok(!log.some((l) => l.startsWith('also:')))
})
