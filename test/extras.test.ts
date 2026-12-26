import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Matrix4, Vector3, type InstancedMesh } from 'three'
import { createController, type Stage } from '../src/journey/controller.ts'
import { foundLine, pageOf } from '../src/ui/extras-words.ts'
import { content, type ShownDua } from '../src/content/index.ts'
import { overlaps } from '../src/engine/collision.ts'
import { bookEntries, EXTRAS, extrasFor, isMeeting, REACH } from '../src/extras/spots.ts'
import { exercisesFor, offered, phrasesOf, practiceFor } from '../src/extras/practice.ts'
import { JOURNEYS, PLANS } from '../src/journey/plans.ts'
import { findRoute } from '../src/journey/route.ts'
import { clearJourney, emptySave, enterInBook, parseSave } from '../src/state/save.ts'
import type { Hud, PlaceMap, Vec2 } from '../src/types.ts'

test('every person and place in the content file has a spot, in its own step', () => {
  assert.deepEqual(EXTRAS.map((e) => e.id).sort(), [...Object.keys(content.people), ...Object.keys(content.places)].sort())
  for (const e of EXTRAS) for (const id of e.acts) {
    const act = PLANS[e.step]!.acts.find((a) => a.id === id)
    assert.equal(act?.place, e.place, `${e.id} in ${e.step}/${id}`)
  }
})
test('every extra can be reached on foot, away from the main acts', async () => {
  for (const e of EXTRAS) {
    const { map } = (await import(`../src/world/${e.place}/map.ts`)) as { map: PlaceMap }
    assert.ok(!overlaps(e, 0.3, map.colliders), `${e.id} is inside something`)
    const end = findRoute(map, map.spawns?.[e.step] ?? map.spawn, e).at(-1)!
    assert.ok(Math.hypot(end.x - e.x, end.z - e.z) < REACH, `${e.id} cannot be reached`)
  }
})
test('meetings: one right answer, a hint, and nobody is left without last words', () => {
  for (const { id, ask, says, end } of Object.values(content.people)) {
    assert.ok(says.length > 0 && end.length > 0, id)
    if (ask) assert.ok(ask.answers.filter((a) => a.right).length === 1 && ask.answers.length > 1 && ask.right && ask.hint, id)
  }
})
test('tawaf offers no extras except before the ones that have a person waiting', () => {
  assert.deepEqual(extrasFor('U3', 'tawaf'), [])
  assert.deepEqual(extrasFor('H8', 'day12'), [])
})

const DUAS = practiceFor(JOURNEYS.hajj)
test('phrases join back to the exact words, and Quran is never cut', () => {
  for (const id of ['D03', 'D11', 'D13', 'D17']) {
    const { arabic, say } = content.duas[id] as ShownDua, parts = phrasesOf(id)
    assert.ok(parts.length >= 3)
    assert.equal(parts.map((p) => p.arabic).join(' '), arabic.join(' '))
    assert.equal(parts.map((p) => p.say).join(' '), say)
  }
  const cut = DUAS.filter((id) => exercisesFor(id).some((e) => e.kind === 'next'))
  assert.deepEqual(cut.sort(), ['D03', 'D11', 'D13', 'D17'])
  for (const id of cut) assert.doesNotMatch((content.duas[id] as ShownDua).source, /^Quran/)
})
test('the next phrase is always among those offered, and only later ones beside it', () => {
  const parts = phrasesOf('D11')
  for (let placed = 0; placed < parts.length; placed++) for (let i = 0; i < 20; i++) {
    const now = offered(parts, placed)
    assert.ok(now.includes(placed) && now.every((n) => n >= placed) && new Set(now).size === now.length && now.length <= 3)
  }
})
test('choices are real duas with different answers, and Umrah and Hajj are never offered as occasions together', () => {
  for (const id of DUAS) for (const e of exercisesFor(id)) if (e.kind !== 'next') {
    assert.ok(e.choices.includes(id) && e.choices.length === 3)
    const answers = e.choices.map((c) => (e.kind === 'when' ? content.duas[c]!.title : (content.duas[c] as ShownDua).meaning))
    assert.equal(new Set(answers).size, 3, id)
    if (e.kind === 'when') assert.ok(!(e.choices.includes('D01') && e.choices.includes('D02')))
  }
})
test('the travel book and film settings survive a reload, and an old save opens as before', () => {
  let save = enterInBook(enterInBook(emptySave(), 'seen', 'L1'), 'met', 'P1')
  assert.equal(enterInBook(save, 'met', 'P1'), save)
  save = { ...save, settings: { ...save.settings, film: { speed: 'slower', wait: true } } }
  assert.deepEqual(parseSave(JSON.stringify(save)), { status: 'ok', save })
  assert.deepEqual(parseSave(JSON.stringify(emptySave())).save, emptySave())
  assert.equal(parseSave(JSON.stringify({ ...save, book: { seen: ['<b>', 7], met: 'x' } })).save.book, undefined)
})


type Offer = { pressed: number; offered: Set<string>; listed: Set<string>; wrong: string[]; done: boolean }
const settle = async () => { for (let i = 0; i < 40; i++) await Promise.resolve() }
/** Answers the steps' own questions rightly. A stub that answers wrongly is asked again for ever, without yielding, so there is a limit. */
function answering(): Stage['ask'] {
  let asked = 0
  return async (q) => {
    assert.ok(++asked < 20, `asked too often: ${q.question}`)
    return q.right ?? q.choices[0]!.id
  }
}

/** Plays a step on the real maps, trying every extra of each act before every press of a main act. */
async function playStep(stepId: string, withExtras: boolean, walks: boolean): Promise<Offer> {
  const out: Offer = { pressed: 0, offered: new Set(), listed: new Set(), wrong: [], done: false }
  let label: string | null = null, open = false
  const hud = new Proxy({}, { get: (_, k) => k === 'setAction' ? (l: string | null) => { label = l }
    : k === 'setExtras' ? (list: { id: string }[]) => { for (const e of list) out.listed.add(e.id) }
      : k === 'showDua' ? async () => {} : k === 'on' ? () => () => {} : () => {} }) as Hud
  const stage: Stage = {
    walks, loadMap: async (id) => ((await import(`../src/world/${id}/map.ts`)) as { map: PlaceMap }).map,
    enterAct: async () => {}, perform: async () => {}, throwAt: async () => {}, taken() {},
    ask: answering(), extras: (list, now) => {
      open = now
      // People stay to the end of their act, whether or not they can be talked to.
      for (const e of extrasFor(stepId, c.current.id)) if (isMeeting(e.id) && !list.some((l) => l.id === e.id)) out.wrong.push(`${e.id} left the stage during ${c.current.id}`)
    },
  }
  const c = createController({
    stepId, pilgrim: 'tariq', leaveMinaOn: '12', stage, hud, onProgress() {}, onError: (e) => { throw e }, onLeaveChoice() {},
    onDone: () => { out.done = true }, ...(withExtras ? { extras: { known: () => false, open: async () => {} } } : {}),
  })
  const move = (at: Vec2) => { for (let i = 0; i < 8; i++) c.send({ type: 'moved', at }) }
  const extraLabel = () => /^(Talk to .+|Look closer|Look again)$/.test(label ?? '')
  await c.start(); await settle()
  let angle = -0.1
  const visited = new Set<string>()
  for (let i = 0; i < 4000 && !out.done; i++) {
    if (!c.ready) { await settle(); continue }
    if (!walks) { await c.doNext(); await settle(); continue }
    const kind = c.current.rite.kind
    const begun = (c.state.memory as { begun?: boolean }).begun === true
    // Once per act: walk up to each extra, the way a curious player would.
    if (withExtras && !begun && !visited.has(c.current.id) && visited.add(c.current.id)) for (const e of extrasFor(stepId, c.current.id)) {
      move(e)
      if (extraLabel()) out.offered.add(e.id)
    }
    if (begun && (kind === 'circuits' || kind === 'legs') && (extraLabel() || open)) out.wrong.push(`${kind}: extras offered during worship`)
    if (kind === 'circuits') {
      const { ring, startAngle } = c.map.circuit!
      const on = (a: number): Vec2 => ({ x: ring.x + ring.rx * Math.cos(startAngle + a), z: ring.z - ring.rz * Math.sin(startAngle + a) })
      if (!label || extraLabel()) { angle += 0.05; c.send({ type: 'moved', at: on(angle) }) }
      else { c.send({ type: 'moved', at: on(c.state.done || angle > 0 ? angle : -0.05) }); await c.act(); out.pressed++ }
    } else {
      const goal = c.target()
      if (goal) move(goal)
      if (goal && extraLabel()) out.wrong.push(`${c.current.id}: an extra has the button at the goal`)
      if (label && !extraLabel()) { await c.act(); out.pressed++ }
    }
    await settle()
  }
  return out
}
const PLAYED = JOURNEYS.hajj.filter((id) => id !== 'H0')

test('the same presses finish every step with or without extras, which never interrupt', async () => {
  for (const id of PLAYED) {
    const without = await playStep(id, false, true), with_ = await playStep(id, true, true)
    assert.ok(without.done && with_.done, id)
    assert.equal(with_.pressed, without.pressed, id)
    assert.deepEqual(with_.wrong, [], id)
  }
})

test('every extra is offered by the action button somewhere, and listed in words', async () => {
  const offered = new Set<string>(), listed = new Set<string>()
  for (const id of PLAYED) {
    for (const e of (await playStep(id, true, true)).offered) offered.add(e)
    for (const e of (await playStep(id, true, false)).listed) listed.add(e)
  }
  const all = EXTRAS.map((e) => e.id).sort()
  assert.deepEqual([...offered].sort(), all, 'never offered when walking')
  assert.deepEqual([...listed].sort(), all, 'never listed under "Also here"')
})

test('every extra is joined to every start by open ground, at the pilgrim\'s real width', async () => {
  const R = 0.4, C = 0.2
  for (const place of new Set(EXTRAS.map((e) => e.place))) {
    const { map } = (await import(`../src/world/${place}/map.ts`)) as { map: PlaceMap }
    const { minX, maxX, minZ, maxZ } = map.bounds
    const W = Math.floor((maxX - minX - 2 * R) / C) + 1, H = Math.floor((maxZ - minZ - 2 * R) / C) + 1
    const at = (k: number) => ({ x: minX + R + (k % W) * C, z: minZ + R + Math.floor(k / W) * C })
    const free = Uint8Array.from({ length: W * H }, (_, k) => (overlaps(at(k), R, map.colliders) ? 0 : 1))
    for (const s of [map.spawn, ...Object.values(map.spawns ?? {})]) {
      const first = Math.round((s.z - minZ - R) / C) * W + Math.round((s.x - minX - R) / C)
      const seen = new Set([first]), todo = [first]
      while (todo.length) {
        const k = todo.pop()!
        for (const n of [k % W ? k - 1 : -1, k % W < W - 1 ? k + 1 : -1, k - W, k + W]) if (free[n] && !seen.has(n)) { seen.add(n); todo.push(n) }
      }
      const points = [...seen].map(at)
      for (const e of EXTRAS) if (e.place === place) assert.ok(points.some((p) => Math.hypot(p.x - e.x, p.z - e.z) < REACH), e.id)
    }
  }
})

test('no crowd figure comes within 1 m of an extra', async () => {
  const { createPeople } = await import('../src/world/people.ts')
  const matrix = new Matrix4(), at = new Vector3()
  for (const place of new Set(EXTRAS.map((e) => e.place))) {
    const { map } = (await import(`../src/world/${place}/map.ts`)) as { map: PlaceMap }
    const spots = EXTRAS.filter((e) => e.place === place)
    const act = PLANS[spots[0]!.step]!.acts.find((a) => a.id === spots[0]!.acts[0])!
    const people = createPeople(map, act, { quality: 'high', still: false, few: false, halvings: 0, clear: spots.map(({ x, z }) => ({ x, z, r: 1.5 })) })
    for (let i = 0; i < 60 * 90; i++) {
      people.update(1 / 60, { x: 999, z: 999 }, 0, null)
      if (i % 12) continue
      people.root.traverse((o) => {
        const mesh = o as InstancedMesh
        if (!mesh.isInstancedMesh || !mesh.geometry.attributes.walk) return
        for (let k = 0; k < mesh.count; k++) {
          mesh.getMatrixAt(k, matrix)
          at.setFromMatrixPosition(matrix)
          for (const e of spots) assert.ok(Math.hypot(at.x - e.x, at.z - e.z) >= 1, `someone at ${e.id}`)
        }
      })
    }
    people.dispose()
  }
})

test('the phrases of every dua join back to the exact Arabic and transliteration', () => {
  const uneven: string[] = []
  for (const d of Object.values(content.duas)) {
    if (d.status === 'checking') continue
    const parts = phrasesOf(d.id)
    assert.equal(parts.map((p) => p.arabic).join(' '), d.arabic.join(' '), d.id)
    if (d.arabic.join(' ').split('\u060c').length !== d.say.split(',').length) uneven.push(d.id)
    else assert.equal(parts.map((p) => p.say).join(' '), d.say, d.id)
  }
  // D08 is Quran, printed without commas, and is never cut.
  assert.deepEqual(uneven, ['D08'])
  assert.ok(!exercisesFor('D08').some((e) => e.kind === 'next'))
})

test('no exercise can show two right answers', () => {
  const bare = (text: string) => text.replace(/[\u064b-\u065f\u0670\u060c ]/g, '')
  for (const id of practiceFor(JOURNEYS.hajj)) for (const e of exercisesFor(id)) {
    if (e.kind === 'next') { assert.equal(new Set(e.phrases.map((p) => p.arabic)).size, e.phrases.length, id); continue }
    const shown = e.choices.map((c) => content.duas[c] as ShownDua)
    for (const other of shown) {
      if (other.id === id) continue
      const right = content.duas[id] as ShownDua
      assert.ok(!bare(other.arabic.join(' ')).includes(bare(right.arabic.join(' '))), `${id}: ${other.id} has the same words`)
      if (e.kind === 'meaning') assert.ok(!other.meaning.includes(right.meaning) && !right.meaning.includes(other.meaning), `${id}: ${other.id} means the same`)
    }
  }
})

test('the people and places count no score and nothing missing', () => {
  const words = JSON.stringify([content.people, content.places])
  const files = ['meeting', 'practice', 'book', 'extras-words'].map((n) => readFileSync(new URL(`../src/ui/${n}.ts`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''))
  for (const text of [words, ...files]) assert.doesNotMatch(text, /\b(score|points|streak|percent|left to find|of 12|well done)\b/i)
})

test('a save from before the extras existed opens with nothing lost', () => {
  const old = {
    version: 1, pilgrim: 'hana', last: 'hajj', leaveMinaOn: '13',
    journeys: { umrah: { current: 'U3', done: ['U1', 'U2'], places: { U3: { actId: 'tawaf', units: 4 } } }, hajj: { current: 'H2', done: ['H0', 'U1', 'H1'] } },
    settings: { motion: 'reduced', quality: 'low', arabicSize: 'large' },
  }
  assert.deepEqual(parseSave(JSON.stringify(old)), { status: 'ok', save: { ...old, settings: { ...old.settings, stick: 'right' } } })
  const left = parseSave(JSON.stringify({ ...old, settings: { ...old.settings, stick: 'left' } }))
  assert.equal(left.save.settings.stick, 'left')
  assert.equal(parseSave(JSON.stringify({ ...old, settings: { stick: 'up' } })).save.settings.stick, 'right')
})

test('damaged film settings and unknown ids in the book do no harm', () => {
  const read = (over: object) => parseSave(JSON.stringify({ ...emptySave(), ...over }))
  for (const film of [{ speed: 1.5, wait: 'yes' }, { speed: 'warp' }, {}]) {
    const { status, save } = read({ settings: { film } })
    assert.equal(status, 'ok')
    assert.deepEqual(save.settings.film, { speed: 'normal', wait: false })
  }
  for (const film of [7, null, 'fast', []]) assert.equal(read({ settings: { film } }).save.settings.film, undefined)
  for (const book of [null, 7, 'x', [], { seen: null, met: [null, {}, '__proto__', 'constructor'] }]) assert.equal(read({ book }).save.book, undefined)
  const unknown = read({ book: { seen: ['L99', 'L1', 'L1'], met: ['P99'], practised: ['D99'] } }).save
  assert.deepEqual(unknown.book, { seen: ['L99', 'L1'], met: ['P99'], practised: ['D99'] })
  assert.deepEqual(pageOf(unknown, 'U1'), { found: [content.places.L1], met: [] })
  assert.equal(foundLine(['L99', 'P99']), null)
})

test('opening an extra does not move the step on or finish it', async () => {
  for (const stepId of PLAYED) {
    let label: string | null = null, opened = 0, done = false
    const hud = new Proxy({}, { get: (_, k) => k === 'setAction' ? (l: string | null) => { label = l } : k === 'showDua' ? async () => {} : k === 'on' ? () => () => {} : () => {} }) as Hud
    const c = createController({
      stepId, pilgrim: 'tariq', leaveMinaOn: '12', hud, onProgress() {}, onError: (e) => { throw e }, onLeaveChoice() {}, onDone: () => { done = true },
      extras: { known: () => false, open: async () => { opened++ } },
      stage: { walks: true, loadMap: async (id) => ((await import(`../src/world/${id}/map.ts`)) as { map: PlaceMap }).map, enterAct: async () => {}, perform: async () => {}, throwAt: async () => {}, taken() {}, ask: answering(), extras() {} },
    })
    await c.start(); await settle()
    const progress = () => JSON.stringify([c.current.id, c.state.done, c.state.total, c.state.complete, (c.state.memory as { begun?: boolean }).begun === true])
    const before = progress()
    for (const e of extrasFor(stepId, c.current.id)) {
      for (let i = 0; i < 8; i++) c.send({ type: 'moved', at: e })
      assert.ok(/^(Talk to .+|Look closer)$/.test(label ?? ''), `${stepId} ${e.id}: the button reads ${label}`)
      const had = opened
      await c.act(); await settle()
      assert.equal(opened, had + 1, e.id)
      assert.equal(progress(), before, `${e.id} changed ${stepId}`)
    }
    assert.equal(done, false)
  }
})

test('clearing one journey empties its book pages, and keeps what the other has learned', () => {
  const inBook = (id: string): string[] => [...bookEntries(id), ...practiceFor([id])]
  let save = emptySave()
  for (const [part, id] of [['met', 'P1'], ['seen', 'L1'], ['practised', 'D03'], ['met', 'P7']] as const) save = enterInBook(save, part, id)
  const umrah = clearJourney(save, 'umrah', JOURNEYS.umrah, inBook)
  assert.deepEqual(umrah.book!.met, ['P7'])
  assert.deepEqual(umrah.book!.seen, [])
  const both = { ...save, journeys: { ...save.journeys, umrah: { current: null, done: ['U1'] } } }
  const hajj = clearJourney(both, 'hajj', JOURNEYS.hajj, inBook)
  assert.deepEqual(hajj.book, { met: ['P1'], seen: ['L1'], practised: ['D03'] })
  assert.deepEqual(hajj.journeys.umrah.done, ['U1'])
})
