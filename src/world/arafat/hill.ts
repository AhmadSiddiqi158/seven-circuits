// The rocky hill of Arafat with its plain white pillar. People need not climb it: all of Arafat is a place of standing.
import { BufferAttribute, BufferGeometry, CylinderGeometry, type Matrix4 } from 'three'
import type { Vec2 } from '../../types.ts'
import { Batch, placed } from '../shared/kit.ts'
import { noise, rock, rockTone, tint } from '../shared/land.ts'
import { dayAndNight, ringOf, type Outdoors } from '../shared/outdoors.ts'
import { block } from '../shared/shapes.ts'
import { seeded } from '../shared/textures.ts'
import { HILL } from './map.ts'

const HEIGHT = 8, TOP = 2.1
const wide = noise(61), small = noise(62)

/** Height above the plain at a point given from the middle of the hill. It meets the ground just inside its collider. */
function rise({ x, z }: Vec2): number {
  const r = Math.hypot(x, z), a = Math.atan2(z, x)
  const foot = HILL.r - 0.35 + 0.3 * Math.sin(a * 3 + 1) * Math.sin(a * 5)
  const t = Math.min(1, Math.max(0, (r - TOP) / (foot - TOP)))
  const slope = HEIGHT * (1 - t) ** 1.05, bumps = Math.min(1, (r - TOP) / 1.5) * Math.min(1, (1 - t) * 5)
  const high = slope + (r > TOP ? bumps * (1.1 * wide(x / 3.1, z / 3.1) + 0.3 * small(x / 1.5, z / 1.5)) : 0)
  // Ledges: rock breaks in steps.
  const step = 1.25, ledge = (Math.floor(high / step) + Math.min(1, Math.max(0, (high / step - Math.floor(high / step) - 0.55) / 0.4))) * step
  return r > foot ? -0.3 : Math.max(-0.05, r < TOP ? HEIGHT : high * 0.25 + ledge * 0.75)
}

export function addHill({ kit, hour, fine, things, shade }: Outdoors): void {
  const sides = fine ? 46 : 32, rings = fine ? 19 : 12, position: number[] = [], land = new Batch()
  const point = (ring: number, side: number) => {
    const a = ((side + (ring % 2) / 2) / sides) * Math.PI * 2, r = (ring / rings) * HILL.r
    const at = { x: Math.cos(a) * r, z: -Math.sin(a) * r }
    return [at.x, rise(at), at.z]
  }
  for (let r = 0; r < rings; r++) for (let i = 0; i < sides; i++) {
    const a = point(r, i), b = point(r + 1, i), c = point(r + 1, i + 1), d = point(r, i + 1)
    if (r % 2) position.push(...a, ...b, ...d, ...b, ...c, ...d)
    else position.push(...a, ...b, ...c, ...a, ...c, ...d)
  }
  // Sandy at the foot and greyer above, one face at a time.
  const bands: { colour: string; faces: number[] }[] = ['#c9b596', '#b7a48a', '#a7978a', '#998b80'].map((colour) => ({ colour, faces: [] }))
  for (let i = 0; i < position.length; i += 9) {
    const y = (position[i + 1]! + position[i + 4]! + position[i + 7]!) / 3 + 0.9 * small(position[i]! * 1.3, position[i + 2]! * 1.3)
    bands[y < 0.35 ? 0 : y < 1.6 ? 1 : (i / 9) % 3 ? 2 : 3]!.faces.push(...position.slice(i, i + 9))
  }
  for (const { colour, faces } of bands) land.add(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(faces), 3)), colour, {
    at: placed(HILL), tone: (p, n) => (0.72 + 0.32 * Math.max(0, n.y)) * (1 + 0.1 * small(p.x / 0.9 + p.y, p.z / 0.9)),
  })
  kit.mesh(land, dayAndNight(hour, 0.1), { name: 'hill', cast: true, receive: true })

  // Boulders on the slopes and round the foot, all inside the round shape that stops people.
  const random = seeded(33), large: Matrix4[] = [], little: Matrix4[] = []
  for (let i = 0; i < (fine ? 175 : 85); i++) {
    const size = 0.25 + random() ** 1.7 * 0.95, a = random() * 6.283, low = i % 3 === 0
    const r = Math.min(HILL.r - size * 1.05, low ? 7 + random() * 1.8 : 2.5 + random() * 4.6), x = Math.cos(a) * r, z = Math.sin(a) * r
    ;(size > 0.66 ? large : little).push(placed({ x: HILL.x + x, y: Math.max(0, rise({ x, z })) - size * 0.3, z: HILL.z + z, turn: random() * 6.28, tilt: (random() - 0.5) * 0.5, scale: [size, size * (0.8 + random() * 0.5), size * (0.75 + random() * 0.3)] }))
  }
  for (const [spots, detail] of [[large, 1], [little, 0]] as const) tint(kit.instances(new Batch().add(rock(17, { detail, rough: 0.42, flat: 0.8 }), '#ffffff', { tone: rockTone }),
    dayAndNight(hour, 0.1), spots, { name: 'hill-rocks', cast: detail > 0, receive: true }), ['#a7978a', '#94867a', '#b8a793', '#8a7d74', '#ad9c86', '#9f8d78'], random)

  // The pillar: a plain square post on two steps, with nothing written on it.
  const at = (y: number) => ({ at: { x: HILL.x, y: HEIGHT + y, z: HILL.z } })
  things.add(block(2.3, 0.5, 2.3), '#e4ddd0', at(-0.2))
  things.add(block(1.6, 0.35, 1.6), '#eee9de', at(0.3))
  things.add(new CylinderGeometry(0.5, 0.62, 2.6, 4, 1).rotateY(Math.PI / 4).translate(0, 1.3, 0), '#fbf9f4', at(0.6))
  things.add(new CylinderGeometry(0.02, 0.5, 0.3, 4, 1).rotateY(Math.PI / 4).translate(0, 0.15, 0), '#f3efe6', at(3.2))
  shade.fade(ringOf(HILL, HILL.r - 0.7, 36), ringOf(HILL, HILL.r + 1.1, 36), 0.34)
}
