import test from 'node:test'
import assert from 'node:assert/strict'
import { overlaps } from '../src/engine/collision.ts'
import { createController, type Stage } from '../src/journey/controller.ts'
import { PLANS } from '../src/journey/plans.ts'
import { createStore } from '../src/state/store.ts'
import type { PlaceId, PlaceMap } from '../src/types.ts'

const load = async (id: PlaceId): Promise<PlaceMap> => (await import(`../src/world/${id}/map.ts`)).map
const settle = async () => { for (let i = 0; i < 40; i++) await Promise.resolve() }
function play(stepId: string, leave: '12' | '13') {
  const out = { progress: 0, done: false, stones: 0 }
  const hud = new Proxy({}, { get: (_, k) => (k === 'showDua' ? async () => {} : k === 'on' ? () => () => {} : () => {}) }) as any
  const stage: Stage = { walks: false, loadMap: load, enterAct: async () => {}, perform: async () => {}, throwAt: async () => {}, taken() {},
    ask: async (q) => q.right ?? (q.choices.some((c) => c.id === leave) ? leave : q.choices[0]!.id) }
  const c = createController({ stepId, pilgrim: 'hana', leaveMinaOn: '12', stage, hud, onProgress: () => { out.progress++ },
    onError: (e) => { throw e }, onLeaveChoice() {}, onDone: () => { out.done = true } })
  c.subscribe((s) => { if (s.type === 'progress' && c.current.rite.kind === 'throws') out.stones++ })
  return { c, out }
}

test('49 pebbles leaving on the 12th, 70 staying to the 13th', async () => {
  for (const [leave, total] of [['12', 49], ['13', 70]] as const) {
    let stones = 0
    for (const id of ['H4', 'H8']) {
      const { c, out } = play(id, leave)
      await c.start(); await settle()
      for (let i = 0; i < 200 && !out.done; i++) { await c.doNext(); await c.doNext(); await settle() }
      assert.ok(out.done, id)
      stones += out.stones
    }
    assert.equal(stones, total)
  }
})

test('a disposed step reports nothing more, however often its buttons are pressed', async () => {
  for (const id of Object.keys(PLANS)) {
    const { c, out } = play(id, '13')
    await c.start(); await settle()
    await c.doNext()
    c.dispose()
    const before = out.progress
    for (let i = 0; i < 20; i++) { void c.act(); await c.doNext(); c.send({ type: 'auto' }); await settle() }
    assert.equal(out.progress, before, id)
    assert.equal(out.done, false, id)
  }
})

test('every zone can be reached with the pilgrim\'s real radius (flood fill)', async () => {
  const R = 0.4, C = 0.2
  for (const id of ['miqat', 'lodging', 'haram', 'masaa', 'mina', 'arafat', 'muzdalifah', 'jamarat'] as const) {
    const m = await load(id)
    const { minX, maxX, minZ, maxZ } = m.bounds
    const W = Math.floor((maxX - minX - 2 * R) / C) + 1, H = Math.floor((maxZ - minZ - 2 * R) / C) + 1
    const at = (k: number) => ({ x: minX + R + (k % W) * C, z: minZ + R + Math.floor(k / W) * C })
    const open = Uint8Array.from({ length: W * H }, (_, k) => (overlaps(at(k), R, m.colliders) ? 0 : 1))
    for (const s of [m.spawn, ...Object.values(m.spawns ?? {})]) {
      const first = Math.round((s.z - minZ - R) / C) * W + Math.round((s.x - minX - R) / C)
      const seen = new Set([first]), todo = [first]
      while (todo.length) {
        const k = todo.pop()!
        for (const n of [k % W ? k - 1 : -1, k % W < W - 1 ? k + 1 : -1, k - W, k + W]) if (open[n] && !seen.has(n)) { seen.add(n); todo.push(n) }
      }
      const points = [...seen].map(at)
      for (const [name, z] of Object.entries(m.zones)) assert.ok(points.some((p) => Math.hypot(p.x - z.x, p.z - z.z) <= z.r), `${id}: ${name}`)
    }
  }
})

test('the store copes with blocked, damaged and newer storage', () => {
  const data = new Map<string, string>()
  const real = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v) }, removeItem: (k: string) => { data.delete(k) } }
  const use = (value: unknown) => Object.defineProperty(globalThis, 'localStorage', { value, configurable: true })
  use({ getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') }, removeItem() { throw new Error('blocked') } })
  const blocked = createStore()
  assert.equal(blocked.notice, 'blocked')
  assert.equal(blocked.save(blocked.load()), false)
  assert.doesNotThrow(() => blocked.reset())
  use(real)
  data.set('learn-umrah-hajj', '{oops')
  assert.equal(createStore().notice, 'unreadable')
  assert.equal(data.get('learn-umrah-hajj-backup'), '{oops')
  createStore().reset()   // “Clear all progress” leaves nothing behind, as the privacy policy says
  assert.equal(data.size, 0)
  data.set('learn-umrah-hajj', '{"version":2,"x":1}')
  const newer = createStore()
  assert.equal(newer.notice, 'newer')
  assert.equal(newer.save(newer.load()), false)
  assert.equal(data.get('learn-umrah-hajj'), '{"version":2,"x":1}')
})
