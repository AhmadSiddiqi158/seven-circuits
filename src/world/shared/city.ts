// A town seen from inside another place: plain blocks with windows, and plain minarets. No real building is copied.
import { ConeGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry, type ColorRepresentation, type Matrix4 } from 'three'
import type { Vec2 } from '../../types.ts'
import type { Hour } from './hours.ts'
import { placed, type Batch } from './kit.ts'
import { archPanel, block, within } from './shapes.ts'
import { seeded } from './textures.ts'

const WALLS = ['#d9cbb6', '#cfbfa8', '#e4d9c8', '#c8b69f', '#d8c3ab', '#dccdb9']

export type CityOptions = {
  hour: Hour; seed: number; count: number
  /** Distances of the nearest and farthest houses, and the height of the streets. */
  from: number; to: number; street?: number
  low: number; high: number
  /** Leaves a view open. */
  open?(at: Vec2): boolean
  middle?: Vec2
}
/** Houses all round, each turned to the middle. Only that side has windows. */
export function addCity(far: Batch, lamps: Batch, { hour, seed, count, from, to, street = 0, low, high, open, middle = { x: 0, z: 0 } }: CityOptions): void {
  const random = seeded(seed)
  for (let i = 0; i < count; i++) {
    const a = ((i + random() * 0.7) / count) * Math.PI * 2, row = (i % 3) / 2, r = from + (to - from) * Math.min(1, row * 0.85 + random() * 0.15)
    const at = { x: middle.x + Math.cos(a) * r, z: middle.z + Math.sin(a) * r }
    const width = 7 + random() * 7, deep = 7 + random() * 4, tall = low + (high - low) * (0.35 * row + 0.65 * random())
    const wall = WALLS[Math.floor(random() * WALLS.length)]!, turn = Math.atan2(middle.x - at.x, middle.z - at.z) + (random() - 0.5) * 0.35
    const roll = [random(), random(), random()] as const
    if (open?.(at)) continue
    const spot = placed({ ...at, y: street, turn }), front = deep / 2
    const under = (n: { y: number; z: number }) => n.y < -0.5 || n.z < -0.9
    far.add(block(width, tall, deep), wall, { at: spot, skip: under, tone: (p) => 0.84 + 0.16 * Math.min(1, p.y / tall) })
    far.add(block(width + 0.3, 0.45, deep + 0.3), wall, { at: within(spot, { y: tall - 0.1 }), skip: under, tone: () => 1.06 })
    if (roll[0] > 0.45) far.add(block(width * 0.4, 2.4, deep * 0.45), wall, { at: within(spot, { x: width * (roll[1] - 0.5) * 0.5, y: tall }), skip: under, tone: () => 0.95 })
    else if (roll[0] > 0.2) far.add(new CylinderGeometry(0.8, 0.8, 1.5, 8).translate(0, 1.1, 0), '#e9e4da', { at: within(spot, { x: width * (roll[1] - 0.5) * 0.6, y: tall }) })
    const columns = Math.max(2, Math.round(width / 2.6)), storeys = Math.floor((tall - 1.6) / 3.1), arched = roll[2] > 0.5
    for (let s = Math.max(0, storeys - 5); s < storeys; s++) for (let c = 0; c < columns; c++) {
      const x = (c + 0.5) * (width / columns) - width / 2, y = tall - 2.9 - (storeys - 1 - s) * 3.1, lit = random() < hour.lamps * 0.5
      const shape = arched ? archPanel({ half: 0.5, bottom: 0, spring: 1.05, rise: 0.45 }, 2) : new PlaneGeometry(0.95, 1.4).translate(0, 0.7, 0)
      ;(lit ? lamps : far).add(shape, lit ? (random() > 0.5 ? '#f0b565' : '#d99a50') : '#7c7f80', { at: within(spot, { x, y, z: front + 0.04 }) })
    }
  }
}

export type MinaretColours = { wall: ColorRepresentation; trim: ColorRepresentation; dome: ColorRepresentation; tip: ColorRepresentation }
/** A plain slender tower with two balconies, `high` metres to the top of its dome. */
export function addMinaret(far: Batch, lamps: Batch, hour: Hour, high: number, { wall, trim, dome, tip }: MinaretColours, sides: number, at?: Matrix4): void {
  const u = high / 42, tower = (y: number, h: number, r0: number, r1: number, colour: ColorRepresentation, n = sides) =>
    far.add(new CylinderGeometry(r1 * u, r0 * u, h * u, n, 1, true).rotateY(Math.PI / n).translate(0, (h * u) / 2, 0), colour, { at: within(at, { y: y * u }) })
  far.add(block(5.2 * u, 17 * u, 5.2 * u), wall, { at, tone: (p) => 0.86 + 0.14 * Math.min(1, p.y / 12) })
  far.add(block(5.8 * u, 0.6 * u, 5.8 * u), trim, { at: within(at, { y: 17 * u }) })
  tower(17.6, 9, 2.1, 1.85, wall, 8)
  tower(28, 6.4, 1.5, 1.35, wall)
  tower(36, 3.4, 0.95, 0.9, wall)
  for (const [y, r] of [[26.4, 1.8], [34.2, 1.32]] as const) {
    far.add(new CylinderGeometry(r * 1.55 * u, r * u, 0.9 * u, sides).translate(0, 0.45 * u, 0), trim, { at: within(at, { y: y * u }) })
    tower(y + 0.9, 0.8, r * 1.55, r * 1.55, wall)
    if (hour.lamps > 0) lamps.add(new CylinderGeometry(r * 1.05 * u, r * 1.05 * u, 0.5 * u, sides, 1, true), '#ffffff', { at: within(at, { y: (y + 2.1) * u }) })
  }
  far.add(new SphereGeometry(1.1 * u, sides, 5, 0, Math.PI * 2, 0, Math.PI * 0.6).scale(1, 1.3, 1), dome, { at: within(at, { y: 39.6 * u }), smooth: true })
  far.add(new ConeGeometry(0.17 * u, 2 * u, 5), tip, { at: within(at, { y: 41.8 * u }) })
}

