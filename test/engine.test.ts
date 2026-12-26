import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import type { Collider, Vec2 } from '../src/types.ts'
import { castSegment, overlaps, resolve } from '../src/engine/collision.ts'
import { createMover, PILGRIM_RADIUS, SPEED, steer } from '../src/engine/movement.ts'
import { ringAngle, ringForward, ringGap, ringPoint, ringScale } from '../src/engine/ring.ts'
import { createQualityMonitor, type QualityStep } from '../src/engine/quality.ts'
import { seeded, wrapAngle } from '../src/engine/maths.ts'
import { InstancedMesh, Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { createCamera } from '../src/engine/camera.ts'
import { makeBody } from '../src/characters/body.ts'
import { createCrowd, type Crowd, type CrowdLayout } from '../src/characters/crowd.ts'
import { footAt, gaitFor, reachLeg, walkingHip } from '../src/characters/poses.ts'

const DT = 1 / 60
const R = PILGRIM_RADIUS
const open = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 }
const box = (x: number, z: number, halfX: number, halfZ: number, angle = 0): Collider => ({ shape: 'box', x, z, halfX, halfZ, angle })
const circle = (x: number, z: number, r: number): Collider => ({ shape: 'circle', x, z, r })
const near = (a: number, b: number, slack = 1e-3) => assert.ok(Math.abs(a - b) <= slack, `${a} should be near ${b}`)
const still = { move: { x: 0, y: 0 } }
// With the camera facing +z, screen right is world -x.
const push = (x: number, z: number) => ({ move: { x: -x, y: z } })
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z)

test('resolve leaves free positions alone and pushes out of circles and boxes', () => {
  assert.deepEqual(resolve({ x: 3, z: 3 }, R, [circle(0, 0, 1)], open), { x: 3, z: 3 })
  near(resolve({ x: 1.1, z: 0 }, R, [circle(0, 0, 1)], open).x, 1 + R)
  near(resolve({ x: 0, z: 1.2 }, R, [box(0, 0, 2, 1)], open).z, 1 + R)
  near(resolve({ x: 0.1, z: 0.9 }, R, [box(0, 0, 2, 1)], open).z, 1 + R) // centre inside: nearest side
  near(resolve({ x: 60, z: 0 }, R, [], open).x, 50 - R)
  const centre = resolve({ x: 0, z: 0 }, R, [circle(0, 0, 1)], open)
  near(Math.hypot(centre.x, centre.z), 1 + R)
})

test('a box angle turns the same way as rotation.y', () => {
  // Turned by +45 degrees, a long x-axis box points to (+x, -z).
  const wall = [box(0, 0, 4, 0.2, Math.PI / 4)]
  assert.equal(overlaps({ x: 2, z: -2 }, R, wall), true)
  assert.equal(overlaps({ x: 2, z: 2 }, R, wall), false)
})

test('walking at an angle slides along a wall', () => {
  const m = createMover({ x: -5, z: 0 })
  const world = { colliders: [box(0, 2, 20, 0.5)], bounds: open }
  for (let i = 0; i < 180; i++) m.update(DT, push(1, 1), 0, world)
  near(m.pos.z, 1.5 - R, 0.002)
  assert.ok(m.pos.x > 0, `slid to ${m.pos.x}`)
})

test('no tunnelling through a thin wall at any angle, even at the fastest speed', () => {
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2
    const m = createMover({ x: 0, z: 0 }, { speed: SPEED.timePassing })
    // A closed 4 m room of walls 2 cm thick, turned by an odd angle.
    const turn = 0.3, wall = (dx: number, dz: number, angle: number) => box(dx, dz, 2.05, 0.01, angle)
    const at = (d: number): [number, number] => [Math.sin(turn + d) * 2, Math.cos(turn + d) * 2]
    const colliders = [0, 1, 2, 3].map((k) => wall(...at((k * Math.PI) / 2), turn + (k * Math.PI) / 2))
    for (let s = 0; s < 300; s++) m.update(DT, push(Math.sin(a), Math.cos(a)), 0, { colliders, bounds: open })
    assert.ok(Math.hypot(m.pos.x, m.pos.z) < 2.5, `escaped at angle ${a}`)
    assert.equal(overlaps(m.pos, R, colliders), false)
  }
})

test('no jitter when pushing into inside corners, square and sharp', () => {
  const corners: Collider[][] = [
    [box(0, 3, 5, 0.5), box(3, 0, 0.5, 5)],
    [box(0, 3, 5, 0.5), box(3, 0, 0.5, 5, -0.6)],
    [circle(0.5, 3.2, 1), circle(2.6, 2.2, 1)],
  ]
  for (const colliders of corners) {
    const m = createMover({ x: 0, z: 0 })
    for (let i = 0; i < 240; i++) m.update(DT, push(0.6, 0.8), 0, { colliders, bounds: open })
    let wobble = 0
    const rest = m.pos
    for (let i = 0; i < 120; i++) {
      m.update(DT, push(0.6, 0.8), 0, { colliders, bounds: open })
      wobble = Math.max(wobble, distance(rest, m.pos))
    }
    assert.ok(wobble < 0.002, `moved ${wobble}`)
    assert.ok(m.speed < 0.1)
  }
})

test('castSegment finds the first collider', () => {
  const from = { x: 0, z: 0 }, to = { x: 10, z: 0 }
  assert.equal(castSegment(from, to, []), 1)
  near(castSegment(from, to, [circle(5, 0, 1), circle(8, 0, 1)]), 0.4)
  near(castSegment(from, to, [box(5, 0, 1, 3)]), 0.4)
  near(castSegment(from, to, [box(5, 0, 1, 3)], 0.5), 0.35)
  near(castSegment(from, to, [box(5, 0, 1, 1, Math.PI / 4)]), (5 - Math.SQRT2) / 10)
  assert.equal(castSegment(from, to, [circle(5, 2, 1), box(5, -3, 1, 1), circle(-3, 0, 1), circle(12, 0, 1)]), 1)
  assert.equal(castSegment(from, to, [circle(0.2, 0, 1)]), 0)
})

test('input follows the given heading and diagonals are not faster', () => {
  const ahead = steer({ x: 0, y: 1 }, Math.PI / 2)
  near(ahead.x, 1); near(ahead.z, 0)
  const right = steer({ x: 1, y: 0 }, 0)
  near(right.x, -1); near(right.z, 0)
  const both = steer({ x: 1, y: 1 }, 1)
  near(Math.hypot(both.x, both.z), 1)
  near(Math.hypot(...Object.values(steer({ x: 0, y: 0.5 }, 2))), 0.5)
})

test('starts and stops promptly', () => {
  const m = createMover({ x: 0, z: 0 })
  const world = { colliders: [], bounds: open }
  for (let i = 0; i < 9; i++) m.update(DT, push(0, 1), 0, world)
  near(m.speed, SPEED.walk, 0.01)
  for (let i = 0; i < 6; i++) m.update(DT, still, 0, world)
  near(m.speed, 0, 0.001)
})

test('turns smoothly by the short way, and also turns fully about', () => {
  const m = createMover({ x: 0, z: 0, heading: 3 })
  let last = m.heading
  for (let i = 0; i < 60; i++) {
    m.update(DT, push(Math.sin(-3), Math.cos(-3)), 0, { colliders: [], bounds: open })
    assert.ok(Math.abs(wrapAngle(m.heading - last)) <= Math.PI * 3 * DT + 1e-9)
    last = m.heading
  }
  near(wrapAngle(m.heading + 3), 0, 0.01)
  const about = createMover({ x: 0, z: 0, heading: 0 })
  for (let i = 0; i < 60; i++) about.update(DT, push(0, -1), 0, { colliders: [], bounds: open })
  near(Math.abs(wrapAngle(about.heading)), Math.PI, 0.02)
})

test('tap to walk arrives without overshooting, gives up when blocked, and yields to the stick', () => {
  const m = createMover({ x: 0, z: 0 })
  const goal = { x: 3, z: 4 }
  let ended = null, steps = 0, closest = Infinity
  m.walkTo(goal)
  while (!ended && steps++ < 600) {
    ended = m.update(DT, still, 0, { colliders: [], bounds: open })
    const left = distance(m.pos, goal)
    assert.ok(left <= closest + 1e-6)
    closest = left
  }
  assert.equal(ended, 'arrived')
  assert.ok(steps < 150, `${steps} steps`)

  const b = createMover({ x: 0, z: 0 })
  const colliders = [box(0, 2, 3, 0.2)]
  b.walkTo({ x: 0, z: 6 })
  ended = null; steps = 0
  while (!ended && steps++ < 600) ended = b.update(DT, still, 0, { colliders, bounds: open })
  assert.equal(ended, 'blocked')
  assert.ok(steps > 80 && steps < 130, `${steps} steps`)
  assert.equal(b.target, null)

  b.walkTo({ x: -5, z: 0 })
  b.update(DT, push(1, 0), 0, { colliders: [], bounds: open })
  assert.equal(b.target, null)
})

// A path across the mosque.
const ring = { x: 0, z: -3.5, rx: 12, rz: 15 }

test('ringForward leads anticlockwise, with left towards the centre', () => {
  // East of the centre, anticlockwise is north (-z) and the centre is west (-x).
  const east = { x: 12, z: -3.5 }
  const ahead = steer({ x: 0, y: 1 }, ringForward(east, ring))
  near(ahead.x, 0, 0.01); near(ahead.z, -1)
  const left = steer({ x: -1, y: 0 }, ringForward(east, ring))
  near(left.x, -1); near(left.z, 0, 0.01)
  const south = steer({ x: 0, y: 1 }, ringForward({ x: 0, z: 11.5 }, ring))
  near(south.x, 1)
  assert.ok(Number.isFinite(ringForward({ x: 0, z: -3.5 }, ring)))
})

test('holding forward for seven circuits keeps the same distance from the centre', () => {
  for (const [scale, speed] of [[1, SPEED.walk], [1.4, SPEED.brisk], [1, SPEED.timePassing]] as const) {
    const m = createMover(ringPoint(-0.8, ring, scale), { speed })
    let turned = 0, last = ringAngle(m.pos, ring)
    while (turned < Math.PI * 14) {
      m.update(DT, push(0, 1), ringForward(m.pos, ring, speed), { colliders: [], bounds: open, ring })
      const now = ringAngle(m.pos, ring)
      turned += wrapAngle(now - last)
      last = now
    }
    near(ringScale(m.pos, ring), scale, 0.01)
  }
})

test('in tawaf a tap ahead walks round the ring, and a tap behind is refused', () => {
  const world = { colliders: [box(0, 0, 5.5, 6.5)], bounds: open, ring }
  const goal = ringPoint(3, ring, 1.3)
  const m = createMover(ringPoint(0.2, ring))
  m.walkTo(goal)
  let ended = null, steps = 0, inner = Infinity
  while (!ended && steps++ < 1200) {
    ended = m.update(DT, still, 0, world)
    inner = Math.min(inner, ringScale(m.pos, ring))
  }
  assert.equal(ended, 'arrived')
  assert.ok(distance(m.pos, goal) < 0.1)
  assert.ok(inner > 0.97, `cut in to ${inner}`)
  m.walkTo(ringPoint(2, ring))
  assert.equal(m.update(DT, still, 0, world), 'behind')
  assert.equal(m.target, null)
  assert.ok(ringGap(ringPoint(3.1, ring), ringPoint(-3.1, ring), ring) > 0) // across the wrap of the angle
  near(ringGap(ringPoint(0, ring), ringPoint(0.1, ring), ring), 1.5, 0.02)
})

test('the quality monitor gives up pixels, then shadows, then crowd, and ignores pauses', () => {
  const given: QualityStep[] = []
  const fast = createQualityMonitor((s) => given.push(s))
  for (let i = 0; i < 2000; i++) fast.frame(i % 100 ? 1 / 60 : 2)
  assert.deepEqual(given, [])
  const slow = createQualityMonitor((s) => given.push(s))
  for (let i = 0; i < 2000; i++) slow.frame(1 / 25)
  assert.deepEqual(given, ['pixelRatio', 'pixelRatio', 'shadows', 'crowd', 'crowd'])
})

test('seeded numbers repeat', () => {
  const a = seeded(7), b = seeded(7)
  for (let i = 0; i < 5; i++) assert.equal(a(), b())
})

describe('walking', () => {
  for (const [who, body] of [['adult', makeBody(1.72, 'man')], ['child', makeBody(1.3, 'child')]] as const) {
    const length = body.thigh + body.shin
    const legAt = (phase: number, speed: number) => {
      const gait = gaitFor(speed, body), hip = walkingHip(phase, gait, body), foot = footAt(phase, gait, body)
      // `short` is how far the ankle stays from where it should be.
      return { ...reachLeg(hip, foot, body, 0), short: Math.max(0, Math.hypot(hip - foot.y, foot.z) - length) }
    }
    test(`${who}: always a walk, with a foot on the ground at every moment`, () => {
      for (let speed = 0.5; speed <= 7; speed += 0.1) {
        const { ground } = gaitFor(speed, body)
        assert.ok(ground > 0.5, `${speed} m/s would be a run`)
        for (let phase = 0; phase < 1; phase += 0.02) {
          const down = [phase, (phase + 0.5) % 1].filter((p) => p < ground).map((p) => legAt(p, speed).short)
          assert.ok(Math.min(...down) < 0.005, `floating at ${speed} m/s, ${phase}`)
        }
      }
    })
    test(`${who}: calm at walking speed and when time passes, a little quicker when brisk`, () => {
      const steps = (speed: number): number => gaitFor(speed, body).rate * 2
      for (let speed = 0.5; speed <= SPEED.walk; speed += 0.1) assert.ok(steps(speed) <= 2.2, `${steps(speed)} steps a second`)
      assert.deepEqual(gaitFor(SPEED.timePassing, body), gaitFor(SPEED.walk, body))
      assert.ok(steps(SPEED.brisk) > steps(SPEED.walk) && steps(SPEED.hurry) > steps(SPEED.brisk))
      assert.ok(steps(SPEED.hurry) < 2.7)
    })
    test(`${who}: the standing leg stays nearly straight and the body level`, () => {
      const { ground } = gaitFor(SPEED.walk, body), heights: number[] = []
      for (let phase = 0; phase < 1; phase += 0.02) {
        heights.push(walkingHip(phase, gaitFor(SPEED.walk, body), body))
        if (phase < ground * 0.7) assert.ok(legAt(phase, SPEED.walk).knee < (25 * Math.PI) / 180)
      }
      assert.ok(Math.max(...heights) - Math.min(...heights) < 0.05)
    })
    test(`${who}: at a real walking speed the foot on the ground does not slide`, () => {
      const speed = 0.8, gait = gaitFor(speed, body)
      const ankle = (phase: number): number => {
        const leg = legAt(phase, speed)
        return Math.sin(leg.thigh) * body.thigh + Math.sin(leg.thigh - leg.knee) * body.shin
      }
      const from = gait.ground * 0.2, to = gait.ground * 0.6
      near(ankle(from) - ankle(to), ((to - from) / gait.rate) * speed, 0.006)
    })
  }
})

describe('crowd', () => {
  const ring = { x: 0, z: 0, rx: 13, rz: 11 }
  const places = (crowd: Crowd): Vec2[] => {
    const blobs = crowd.root.children.at(-1) as InstancedMesh, m = new Matrix4()
    return Array.from({ length: blobs.count }, (_, i) => {
      blobs.getMatrixAt(i, m)
      return { x: m.elements[12]!, z: m.elements[14]! }
    })
  }
  const layouts: Record<string, CrowdLayout> = {
    ring: { kind: 'ring', ring },
    lane: { kind: 'lane', from: { x: 0, z: 0 }, to: { x: 0, z: 40 }, width: 8 },
    rows: { kind: 'rows', centre: { x: 0, z: 0 }, heading: 0, columns: 8, pose: 'sit' },
  }
  for (const [name, layout] of Object.entries(layouts)) {
    test(`${name}: the same seed gives the same crowd, and setCount shows fewer`, () => {
      const a = createCrowd({ count: 40, seed: 5, layout }), b = createCrowd({ count: 40, seed: 5, layout })
      for (let i = 0; i < 60; i++) { a.update(1 / 60); b.update(1 / 60) }
      assert.deepEqual(places(a), places(b))
      a.setCount(15)
      assert.equal(places(a).length, 15)
      const people = (a.root.children.slice(0, -1) as InstancedMesh[]).reduce((sum, mesh) => sum + mesh.count, 0)
      assert.equal(people, 15)
      a.setCount(500)
      assert.equal(a.count, 40)
      a.dispose()
      b.dispose()
    })
  }
  test('the ring flows anticlockwise, inside its lanes', () => {
    const crowd = createCrowd({ count: 30, seed: 2, layout: layouts.ring! })
    const before = places(crowd)
    crowd.update(0.1)
    places(crowd).forEach((p, i) => {
      const turned = wrapAngle(ringAngle(p, ring) - ringAngle(before[i]!, ring))
      assert.ok(turned > 0, `person ${i} went backwards`)
      const scale = ringScale(p, ring)
      assert.ok(scale > 0.99 && scale < 2.01, `person ${i} at ${scale}`)
    })
  })
  test('nobody ever touches the player, standing or running against the flow', () => {
    const crowd = createCrowd({ count: 150, seed: 9, layout: layouts.ring! })
    let angle = 0
    for (let i = 0; i < 1200; i++) {
      if (i > 300) angle -= 4.6 / 60 / 14
      const player = ringPoint(angle, ring, 1.4)
      crowd.update(1 / 60, player, i > 300 ? ringForward(player, ring) + Math.PI : undefined)
      const near = Math.min(...places(crowd).map((p) => Math.hypot(p.x - player.x, p.z - player.z)))
      assert.ok(near >= 0.74, `${near} m at frame ${i}`)
    }
  })
  test('people stand on the ground, also on a ramp', () => {
    const crowd = createCrowd({ count: 12, seed: 4, layout: layouts.ring!, ground: ({ x }) => x * 0.1 })
    crowd.update(1 / 60)
    const spot = new Matrix4()
    crowd.root.traverse((o) => {
      if (!(o instanceof InstancedMesh)) return
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, spot)
        assert.ok(Math.abs(spot.elements[13]! - spot.elements[12]! * 0.1) < 0.02)
      }
    })
    crowd.dispose()
  })
  test('an empty crowd is allowed', () => {
    const crowd = createCrowd({ count: 0, seed: 1, layout: layouts.ring! })
    crowd.update(0.1, { x: 0, z: 0 }, 0)
    assert.equal(places(crowd).length, 0)
  })
})

test('the pilgrim stays in the picture with a wall right behind them', () => {
  const wall = box(0, -5, 20, 5)                                     // the wall's face is at z = 0, and the pilgrim looks away from it
  for (const aspect of [360 / 740, 1280 / 800]) for (const gap of [R, 1, 3, 6, 20]) {
    const lens = new PerspectiveCamera(50, aspect), camera = createCamera(lens)
    camera.setColliders([wall])
    camera.snap({ pos: { x: 0, z: gap }, heading: 0, speed: 0 })
    lens.updateMatrixWorld()
    assert.ok(lens.position.z > 0, `${gap} m from the wall the camera is inside it`)
    for (const height of [0, 1.7]) {
      const { x, y } = new Vector3(0, height, gap).project(lens)
      assert.ok(Math.abs(x) < 0.01 && Math.abs(y) < 0.75, `${gap} m from the wall, ${height} m up is at ${y}`)
    }
  }
})
