// The three walls and their basins. They are plain markers of dressed stone: no face, no target, and nothing reacts.
import { BufferAttribute, BufferGeometry, OctahedronGeometry } from 'three'
import { castSegment } from '../../engine/collision.ts'
import type { Vec2 } from '../../types.ts'
import { box } from '../plan.ts'
import { Batch, placed } from '../shared/kit.ts'
import { dayAndNight } from '../shared/outdoors.ts'
import { addPool, type Scenery } from '../shared/scenery.ts'
import { roundedOutline } from '../shared/shapes.ts'
import { seeded } from '../shared/textures.ts'
import { BASIN, PILLARS } from './map.ts'

const RIM = 0.95, WALL = 0.6                                         // height of the rim; half the thickness of a wall
const STONE = ['#a9aeb3', '#b1b6ba', '#a2a8ae', '#b7bbbd'] as const

type Level = { outline: Vec2[]; y: number }
/** The surface between two outlines with the same number of points. */
function band(a: Level, b: Level): BufferGeometry {
  const points: number[] = []
  for (let i = 0; i < a.outline.length; i++) {
    const j = (i + 1) % a.outline.length, p = a.outline[i]!, q = a.outline[j]!, r = b.outline[j]!, s = b.outline[i]!
    points.push(p.x, a.y, p.z, q.x, a.y, q.z, r.x, b.y, r.z, p.x, a.y, p.z, r.x, b.y, r.z, s.x, b.y, s.z)
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
}
/** Points at equal steps along a closed outline, so that stones have equal lengths. */
function evenly(outline: Vec2[], count: number, shift: number): Vec2[] {
  const lengths = outline.map((p, i) => Math.hypot(outline[(i + 1) % outline.length]!.x - p.x, outline[(i + 1) % outline.length]!.z - p.z))
  const total = lengths.reduce((a, b) => a + b, 0)
  return Array.from({ length: count }, (_, n) => {
    let left = (((n + shift) / count) * total) % total, i = 0
    while (left > lengths[i]!) left -= lengths[i++]!
    const p = outline[i]!, q = outline[(i + 1) % outline.length]!, t = lengths[i]! ? left / lengths[i]! : 0
    return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }
  })
}

/** Returns a function to call in each step: a wall that comes between the camera and the pilgrim turns thin. */
export function addPillars(scenery: Scenery, still: boolean): (dt: number, player: Vec2) => void {
  const { kit, hour, fine, things, walls, shade, ground } = scenery
  const eye: Vec2 = { x: 0, z: 1000 }
  const inWay = Object.values(PILLARS).map((p, n) => {
    const stone = new Batch()
    const at = placed({ x: p.x, z: p.z }), random = seeded(40 + n)
    const oval = (r: number, corner = fine ? 8 : 5) => roundedOutline(0, p.length / 2 + BASIN.end - BASIN.side, r, corner)

    // The basin: a pale rim with a rounded top, a dark foot, and gravel inside.
    const rim: [number, number, string][] = [
      [BASIN.side, 0, '#8c9399'], [BASIN.side, 0.16, '#8c9399'], [BASIN.side - 0.05, 0.2, '#e3e4e1'], [BASIN.side - 0.05, RIM - 0.14, '#e3e4e1'],
      [BASIN.side, RIM - 0.12, '#f3f2ee'], [BASIN.side, RIM - 0.03, '#f3f2ee'], [BASIN.side - 0.07, RIM, '#f3f2ee'],
      [BASIN.side - 0.36, RIM, '#f3f2ee'], [BASIN.side - 0.42, RIM - 0.05, '#c9ccca'], [BASIN.side - 0.5, 0.2, '#c9ccca'],
    ]
    for (let i = 0; i + 1 < rim.length; i++) {
      const [r0, y0] = rim[i]!, [r1, y1, colour] = rim[i + 1]!
      things.add(band({ outline: oval(r0), y: y0 }, { outline: oval(r1), y: y1 }), colour, { at, tone: (q) => 0.9 + 0.1 * Math.min(1, q.y / 0.5), smooth: false })
    }
    things.add(band({ outline: oval(BASIN.side - 0.48), y: 0.2 }, { outline: oval(0.02), y: 0.3 }), '#8f8a82', { at, tone: () => 0.86 })
    const gravel = Math.round(p.length * (fine ? 34 : 10))
    for (let i = 0; i < gravel; i++) {
      const side = random() > 0.5 ? 1 : -1, r = 0.035 + random() * 0.045
      walls.add(new OctahedronGeometry(r, 0), ['#a0968a', '#857d73', '#948b7f', '#ada397'][Math.floor(random() * 4)]!, {
        at: { x: p.x + side * (0.75 + random() ** 1.3 * 1.05), y: 0.25, z: p.z + (random() - 0.5) * (p.length + 1.4), turn: random() * 6, tilt: random(), scale: [1.2, 1, 1] },
        skip: (normal) => normal.y < -0.3,
      })
    }

    // The wall: courses of large stones that lean in a little, over a darker core that shows as joints.
    const courses = Math.round(p.height / 0.84), high = (p.height - 0.5) / courses, long = 1.55
    const thick = (y: number) => WALL - 0.12 * (y / p.height)
    const plan = (y: number, grow = 0) => roundedOutline(0, p.length / 2 - thick(y), thick(y) + grow, fine ? 5 : 3)
    const core = fine ? -0.075 : -0.15
    stone.add(band({ outline: plan(0, core), y: 0.2 }, { outline: plan(p.height, core), y: p.height - 0.2 }), '#7e858c', { at })
    for (let c = 0; c < courses; c++) {
      const y0 = 0.2 + c * high + 0.02, y1 = 0.2 + (c + 1) * high - 0.02
      const around = 2 * (p.length - WALL * 2) + Math.PI * 2 * WALL, blocks = Math.round(around / long), cuts = fine ? 4 : 2, gap = 0.02 / long
      const count = blocks * cuts, low = evenly(plan(y0), count * 10, (c % 2) * 5 * cuts), top = evenly(plan(y1), count * 10, (c % 2) * 5 * cuts)
      for (let b = 0; b < blocks; b++) {
        const points: number[] = []
        for (let k = 0; k < cuts; k++) {
          const from = (b + Math.max(gap, k / cuts)) * cuts * 10, to = (b + Math.min(1 - gap, (k + 1) / cuts)) * cuts * 10
          const pick = (line: Vec2[], v: number) => {
            const i = Math.floor(v), t = v - i, u = line[i % line.length]!, w = line[(i + 1) % line.length]!
            return { x: u.x + (w.x - u.x) * t, z: u.z + (w.z - u.z) * t }
          }
          const a = pick(low, from), d = pick(low, to), e = pick(top, to), f = pick(top, from)
          points.push(a.x, y0, a.z, d.x, y0, d.z, e.x, y1, e.z, a.x, y0, a.z, e.x, y1, e.z, f.x, y1, f.z)
        }
        const level = 0.94 + random() * 0.1
        stone.add(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3)), STONE[Math.floor(random() * STONE.length)]!,
          { at, tone: (q) => level * (0.8 + 0.2 * Math.min(1, q.y / 2.4)) })
      }
    }
    // A plain coping.
    const cap = p.height - 0.3
    const coping: [number, number][] = [[core, cap], [0.09, cap + 0.02], [0.09, cap + 0.2], [0.03, cap + 0.26]]
    for (let i = 0; i + 1 < coping.length; i++) {
      stone.add(band({ outline: plan(cap, coping[i]![0]), y: coping[i]![1] }, { outline: plan(cap, coping[i + 1]![0]), y: coping[i + 1]![1] }), '#c6cacb', { at })
    }
    stone.add(band({ outline: plan(cap, 0.03), y: cap + 0.26 }, { outline: plan(cap, -0.47), y: cap + 0.3 }), '#cdd1d1', { at })

    // Shade round the basin, and a quiet line on the floor where people stand.
    const world = (r: number) => oval(r).map((q) => ({ x: q.x + p.x, z: q.z + p.z }))
    shade.fade(world(BASIN.side), world(BASIN.side + 1.1), 0.36)
    for (const [r, wide, colour] of [[4.6, 0.32, '#8fa3ad'], [4.98, 0.07, '#8fa3ad']] as const) {
      ground.add(band({ outline: oval(r + wide), y: 0.012 }, { outline: oval(r), y: 0.012 }), colour, { at })
    }
    for (const side of [-1, 1]) for (const z of [-0.3, 0.3]) addPool(scenery, { x: p.x + side * 4.4, z: p.z + z * p.length * 1.4 }, 5.5, 0.24)

    const material = dayAndNight(hour, 0.3)
    material.transparent = true
    const mesh = kit.mesh(stone, material, { name: `pillar-${n + 1}`, cast: true, receive: true })!
    mesh.onBeforeRender = (_renderer, _scene, camera) => { eye.x = camera.position.x; eye.z = camera.position.z }
    return { material, solid: [box(p.x, p.z, WALL * 2, p.length)] }
  })
  return (dt, player) => {
    for (const { material, solid } of inWay) {
      const to = castSegment(eye, player, solid, 0.3) < 1 ? 0.12 : 1
      material.opacity += (to - material.opacity) * (still ? 1 : Math.min(1, dt * 9))
      material.depthWrite = material.opacity > 0.6
    }
  }
}
