import test from 'node:test'
import assert from 'node:assert/strict'
import { castSegment, overlaps, resolve } from '../src/engine/collision.ts'
import { angleAt } from '../src/rites/circuits.ts'
import { riteFor } from '../src/rites/index.ts'
import type { RiteState, Vec2 } from '../src/types.ts'
import { map } from '../src/world/haram/map.ts'

const RADIUS = 0.4
const FULL = Math.PI * 2
const circuit = map.circuit!
const inside = (p: Vec2) =>
  p.x >= map.bounds.minX + RADIUS && p.x <= map.bounds.maxX - RADIUS &&
  p.z >= map.bounds.minZ + RADIUS && p.z <= map.bounds.maxZ - RADIUS
const free = (p: Vec2) => inside(p) && !overlaps(p, RADIUS, map.colliders)
const clear = (from: Vec2, to: Vec2) => castSegment(from, to, map.colliders, RADIUS) === 1
const turnFromLine = (p: Vec2) => (angleAt(p.x, p.z) - circuit.startAngle + FULL * 2) % FULL
/** Point on the ideal ring; t grows anticlockwise from above, like the walk. */
const onRing = (t: number): Vec2 => ({ x: circuit.ring.x + circuit.ring.rx * Math.cos(t), z: circuit.ring.z - circuit.ring.rz * Math.sin(t) })
/** Walks towards a point in small steps, sliding along whatever is in the way, as the engine does. */
function push(from: Vec2, to: Vec2, steps = 600): Vec2 {
  let p = from
  for (let i = 0; i < steps; i++) {
    const dx = to.x - p.x, dz = to.z - p.z, far = Math.hypot(dx, dz)
    if (far < 0.05) break
    const step = Math.min(0.08, far)
    p = resolve({ x: p.x + (dx / far) * step, z: p.z + (dz / far) * step }, RADIUS, map.colliders, map.bounds)
  }
  return p
}

test('the start line runs through the Black Stone corner and the start zone', () => {
  assert.ok(Math.abs(circuit.startAngle - angleAt(5.5, 6.5)) < 1e-9)
  const { start } = map.zones
  const off = Math.min(turnFromLine(start!), FULL - turnFromLine(start!))
  assert.ok(off < 0.01, `start zone is ${off} rad from the line`)
  const onEllipse = ((start!.x - circuit.ring.x) / circuit.ring.rx) ** 2 + ((start!.z - circuit.ring.z) / circuit.ring.rz) ** 2
  assert.ok(Math.abs(onEllipse - 1) < 0.01)
})

test('the Yemeni Corner comes after the Hijr, about three quarters of the way round', () => {
  const yemeni = circuit.marks.yemeni!
  assert.ok(Math.abs(yemeni - turnFromLine({ x: -5.5, z: 6.5 })) < 1e-9)
  assert.ok(yemeni / FULL > 0.7 && yemeni / FULL < 0.82, `${yemeni / FULL} of a turn`)
  assert.ok(turnFromLine({ x: 5.5, z: 3.5 }) < turnFromLine({ x: 0, z: -14.5 }), 'door before the Hijr')
  assert.ok(turnFromLine({ x: 0, z: -14.5 }) < yemeni, 'Hijr before the Yemeni Corner')
  assert.ok(Math.abs(turnFromLine(map.zones.yemeni!) - yemeni) < 0.05)
})

test('the whole ideal ring is free for a pilgrim', () => {
  for (let i = 0; i < 1440; i++) {
    const p = onRing((i / 1440) * FULL)
    assert.ok(free(p), `blocked at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`)
  }
})

test('walking the ring from the start zone counts one circuit and passes the Yemeni mark', () => {
  const rite = riteFor({ kind: 'circuits', total: 7 })
  let state: RiteState = rite.start({ kind: 'circuits', total: 7 }, map)
  const seen: string[] = []
  const send = (event: Parameters<typeof rite.update>[1]) => {
    const next = rite.update(state, event)
    state = next.state
    for (const s of next.signals) if (s.type === 'cue') seen.push(s.id)
  }
  const { ring } = circuit, { start } = map.zones
  const from = Math.atan2(-(start!.z - ring.z) / ring.rz, (start!.x - ring.x) / ring.rx)
  send({ type: 'moved', at: { x: start!.x, z: start!.z } })
  send({ type: 'acted', zone: 'start' })
  for (let i = 1; i <= 365; i++) send({ type: 'moved', at: onRing(from + (i / 360) * FULL) })
  assert.equal(state.done, 1)
  assert.deepEqual(seen.slice(0, 3), ['start', 'mark:yemeni', 'unit'])
})

test('nobody can pass between the Hijr wall and the Kaaba, or into the Hijr from any side', () => {
  const insideHijr = (p: Vec2) => p.z < -6.9 && Math.hypot(p.x, p.z + 8.5) < 4.8
  for (const side of [-1, 1]) {
    for (let z = -8.6; z <= -6.4; z += 0.1) {
      assert.ok(!clear({ x: side * 10, z }, { x: 0, z: -8 }), `open at ${side * 10}, ${z}`)
      assert.ok(!insideHijr(push({ x: side * 10, z }, { x: 0, z: -9 })), `slid in from ${side * 10}, ${z}`)
    }
  }
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * FULL
    const from = { x: 13 * Math.cos(a), z: -3.5 - 16 * Math.sin(a) }
    assert.ok(!insideHijr(push(from, { x: 0, z: -9 })), `slid in from ${from.x}, ${from.z}`)
  }
})

test('every zone, path point and the spawn is inside the bounds and free', () => {
  const needed = ['gate', 'view', 'start', 'maqam', 'zamzam', 'exit', 'yemeni']
  assert.deepEqual(Object.keys(map.zones).sort(), [...needed].sort())
  for (const [name, zone] of Object.entries(map.zones)) {
    assert.ok(free(zone), `zone ${name}`)
    assert.ok(zone.label.length > 3)
  }
  for (const [name, points] of Object.entries(map.paths)) points.forEach((p, i) => assert.ok(free(p), `path ${name}, point ${i}`))
  assert.ok(free(map.spawn))
})

test('each path is clear all the way and ends in its zone', () => {
  assert.deepEqual(Object.keys(map.paths).sort(), Object.keys(map.zones).sort())
  for (const [name, points] of Object.entries(map.paths)) {
    const last = points.at(-1)!, zone = map.zones[name]!
    assert.ok(Math.hypot(last.x - zone.x, last.z - zone.z) < 0.5, `path ${name} stops outside its zone`)
    for (let i = 1; i < points.length; i++) assert.ok(clear(points[i - 1]!, points[i]!), `path ${name}, part ${i}`)
  }
})

test('the gate passage is open across its width, and the arcade is closed elsewhere', () => {
  for (const x of [0.5, 2, 4, 6, 7.5]) assert.ok(clear({ x, z: 57 }, { x, z: 40 }), `blocked at x = ${x}`)
  const { gate } = map.zones
  assert.ok(Math.abs(Math.sin(map.spawn.heading)) < 1e-9 && Math.cos(map.spawn.heading) < 0, 'spawn faces in')
  assert.ok(map.spawn.z > gate!.z)
  for (let i = 0; i < 360; i++) {
    const a = (i / 360) * FULL
    const p = push({ x: 40 * Math.cos(a), z: -40 * Math.sin(a) }, { x: 60 * Math.cos(a), z: -60 * Math.sin(a) }, 300)
    const inPassage = p.z > 44 && p.x > 0 && p.x < 8
    const inExit = p.x > 44 && Math.abs(p.z) < 3
    assert.ok(inPassage || inExit || Math.hypot(p.x, p.z) < 46, `got out at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`)
  }
})

test('praying behind the Maqam keeps it between the pilgrim and the Kaaba', () => {
  const { maqam } = map.zones
  assert.deepEqual(maqam!.face, circuit.centre)
  const toKaaba = castSegment(maqam!, { x: 7, z: -0.17 }, map.colliders)
  assert.ok(toKaaba < 1, 'the Maqam is on the way')
  assert.ok(maqam!.x > 17)
})
