// The walls of the room, seen from inside only: windows and the door behind, a low wall in front.
import { BufferAttribute, BufferGeometry, CylinderGeometry, ExtrudeGeometry, PlaneGeometry, Shape, type ColorRepresentation, type Matrix4 } from 'three'
import { COLOURS } from '../haram/parts.ts'
import { placed } from '../shared/kit.ts'
import { addVoussoirs, archPanel, archWall, block, within, type Opening } from '../shared/shapes.ts'
import type { Room, Side } from './index.ts'
import { DOOR, ROOM, WINDOWS } from './map.ts'

export const HIGH = 3.1
const LOW = 0.95, THICK = 0.3
const PLASTER = '#f3e6cf', TINT = '#7fada5', CLAY = '#b8704a', TEAL = '#2f7f73', WOOD = '#9a7148', DARK = '#7a5636'
export const door: Opening = { half: DOOR.half, spring: 1.75, rise: 0.85 }
const windows: Opening[] = WINDOWS.map((x) => ({ x, half: 1.05, bottom: 0.95, spring: 1.9, rise: 0.8 }))

export function addWalls(r: Room): void {
  const { halfX, halfZ } = ROOM
  addBackWall(r.back, placed({ z: -halfZ }))
  for (const side of [-1, 1]) addSideWall(side < 0 ? r.left : r.right, placed({ x: side * halfX, turn: (-side * Math.PI) / 2 }), side)
  addPlainWall(r, placed({ z: halfZ, turn: Math.PI }), halfX * 2, LOW)
  const { o: { shade } } = r, corner = (x: number, z: number) => ({ x: x * halfX, z: z * halfZ }), inner = (x: number, z: number) => ({ x: x * (halfX - 1.3), z: z * (halfZ - 1.3) })
  const around = [[-1, -1], [-1, 1], [1, 1], [1, -1]] as const
  shade.fade(around.map(([x, z]) => corner(x, z)), around.map(([x, z]) => inner(x, z)), 0.36)
}

/** A sloping top edge. It gives the wall its thickness from inside and cannot be seen from behind. */
type Painted = { walls: Side['walls'] }
function edge({ walls }: Painted, at: Matrix4, width: number, high: number, x = 0): void {
  walls.add(new PlaneGeometry(width, 0.36).translate(0, 0.18, 0), '#fbf5e8', { at: within(at, { x, y: high, tilt: -0.95 }) })
  walls.add(new PlaneGeometry(width, 0.1), WOOD, { at: within(at, { x, y: high - 0.05, z: 0.03 }) })
}
/** The painted lower part of a wall, with the woven band of the game above it. It leaves out the door. */
function dado({ walls }: Painted, at: Matrix4, from: number, to: number, high: number): void {
  const width = to - from, x = (from + to) / 2
  const lay = (y0: number, y1: number, colour: ColorRepresentation, z: number) => walls.add(new PlaneGeometry(width, y1 - y0), colour, { at: within(at, { x, y: (y0 + y1) / 2, z }) })
  lay(0, high, TINT, 0.012)
  lay(0, 0.14, DARK, 0.02)
  lay(high, high + 0.04, CLAY, 0.016); lay(high + 0.04, high + 0.22, '#f5e4bc', 0.016); lay(high + 0.22, high + 0.26, CLAY, 0.016)
  const count = Math.round(width / 0.27)
  for (let i = 0; i < count; i++) walls.add(new PlaneGeometry(0.115, 0.115).rotateZ(Math.PI / 4), i % 2 ? TEAL : CLAY, { at: within(at, { x: from + (i + 0.5) * (width / count), y: high + 0.13, z: 0.024 }) })
}
const sheet = (points: number[]) => new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
const lit = (p: { y: number }) => 0.88 + 0.12 * Math.min(1, p.y / 2)

function addPlainWall(r: Painted, at: Matrix4, width: number, high: number): void {
  r.walls.add(new PlaneGeometry(width, high).translate(0, high / 2, 0), PLASTER, { at, tone: lit })
  dado(r, at, -width / 2, width / 2, 0.55)
  edge(r, at, width, high)
}

/** High at the back of the room and low near the camera, with a curved step between. */
function addSideWall(r: Painted, at: Matrix4, side: number): void {
  const { halfZ } = ROOM, s = new Shape(), step = 1.1
  const x = (z: number) => z * side                  // local x runs along z, one way or the other
  s.moveTo(x(-halfZ), 0)
  s.lineTo(x(halfZ), 0)
  s.lineTo(x(halfZ), LOW)
  s.lineTo(x(step + 1.4), LOW)
  const curve = Array.from({ length: 9 }, (_, i) => { const t = i / 8, e = t * t * (3 - 2 * t); return { z: step + 1.4 - 1.4 * t, y: LOW + (HIGH - LOW) * e } })
  for (const p of curve) s.lineTo(x(p.z), p.y)
  s.lineTo(x(-halfZ), HIGH)
  s.closePath()
  r.walls.add(new ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false }).translate(0, 0, -0.01), PLASTER, { at, tone: lit, skip: (n) => n.z < 0.9 })
  const ends = (a: number, b: number): [number, number] => [Math.min(x(a), x(b)), Math.max(x(a), x(b))]
  dado(r, at, ...ends(-halfZ, halfZ), 0.55)
  // One top edge follows the whole outline, front to back.
  const line = [{ z: halfZ, y: LOW }, ...curve, { z: -halfZ, y: HIGH }]
  const strip = (rise: number, back: number, colour: string, out: number) => {
    const points: number[] = [], shifted = line.map((p, i) => {
      const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!, long = Math.hypot(b.z - a.z, b.y - a.y)
      return [x(p.z + ((b.y - a.y) / long) * rise), p.y + ((a.z - b.z) / long) * rise, back]
    })
    for (let i = 0; i + 1 < line.length; i++) {
      const p = line[i]!, q = line[i + 1]!, a = [x(p.z), p.y, 0], b = [x(q.z), q.y, 0], c = shifted[i + 1]!, d = shifted[i]!
      points.push(...((side > 0) === (rise > 0) ? [...a, ...c, ...b, ...a, ...d, ...c] : [...a, ...b, ...c, ...a, ...c, ...d]))
    }
    r.walls.add(sheet(points), colour, { at: within(at, { z: out }) })
  }
  strip(0.21, -0.29, '#fbf5e8', 0)
  strip(-0.1, 0, WOOD, 0.03)
}

function addBackWall(r: Side, at: Matrix4): void {
  const { walls, things, metal, cloth, fine } = r, width = ROOM.halfX * 2, segments = fine ? 9 : 5
  walls.add(archWall(width, 0, HIGH, THICK, [door, ...windows], segments), PLASTER, { at, tone: lit, skip: (n) => n.z < -0.9 || n.y > 0.9 })
  dado(r, at, -width / 2, -door.half - 0.2, 0.55)
  dado(r, at, door.half + 0.2, width / 2, 0.55)
  edge(r, at, width, HIGH)

  // The door: two leaves with panels, a brass handle and a light above.
  addVoussoirs(walls, door, segments, 0.2, 0.05, ['#f7ecd6', COLOURS.warm], at)
  for (const s of [-1, 1]) {
    walls.add(block(0.2, door.spring, 0.05), '#efe0c3', { at: within(at, { x: s * (door.half + 0.1), z: 0.025 }) })
    things.add(block(door.half - 0.02, door.spring, 0.06), WOOD, { at: within(at, { x: s * (door.half / 2), z: -0.14 }) })
    for (const [y, h] of [[0.16, 0.62], [0.94, 0.68]] as const) {
      things.add(block(door.half - 0.26, h, 0.05), DARK, { at: within(at, { x: s * (door.half / 2), y, z: -0.12 }) })
      things.add(block(door.half - 0.38, h - 0.12, 0.05), '#b0875a', { at: within(at, { x: s * (door.half / 2), y: y + 0.06, z: -0.105 }) })
    }
    metal.add(block(0.04, 0.24, 0.05), COLOURS.gold, { at: within(at, { x: s * 0.09, y: 0.82, z: -0.08 }) })
  }
  walls.add(archPanel({ ...door, bottom: door.spring - 0.02 }, segments), WOOD, { at: within(at, { z: -0.13 }) })
  for (let i = 1; i < 6; i++) things.add(block(0.04, 0.72, 0.03), DARK, { at: within(at, { y: door.spring, z: -0.11, roll: Math.PI / 2 - (i * Math.PI) / 6 }) })
  things.add(block(door.half * 2 + 0.1, 0.07, 0.08), DARK, { at: within(at, { y: door.spring - 0.03, z: -0.13 }) })

  // The windows: thin wooden frames, a sill, and curtains tied to the sides.
  for (const o of windows) {
    const x = o.x!, top = o.spring + o.rise, low = o.bottom!
    addVoussoirs(walls, o, segments, 0.14, 0.04, ['#efe0c3', '#efe0c3'], at)
    for (const s of [-1, 1]) walls.add(block(0.14, o.spring - low, 0.04), '#efe0c3', { at: within(at, { x: x + s * (o.half + 0.07), y: low, z: 0.02 }) })
    walls.add(block(o.half * 2 + 0.44, 0.08, 0.22), WOOD, { at: within(at, { x, y: low - 0.08, z: 0.06 }) })
    things.add(block(0.05, top - low - 0.02, 0.05), WOOD, { at: within(at, { x, y: low, z: -0.16 }) })
    things.add(block(o.half * 2, 0.05, 0.05), WOOD, { at: within(at, { x, y: o.spring, z: -0.16 }) })
    metal.add(new CylinderGeometry(0.022, 0.022, o.half * 2 + 1.2, 6).rotateZ(Math.PI / 2), COLOURS.brass, { at: within(at, { x, y: top + 0.12, z: 0.13 }) })
    for (const s of [-1, 1]) {
      // Each curtain is gathered at a tie, so it is narrow in the middle.
      const folds = 9, wave = (i: number, f: number) => x + s * (o.half + 0.42 - f * (i / folds)), depth = (i: number) => 0.09 + (i % 2) * 0.07
      const rows = [[0.62, 0.42], [1.25, 0.24], [1.36, 0.22], [2.1, 0.46], [top + 0.12, 0.6]] as const, points: number[] = []
      for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < folds; i++) {
        const [y0, w0] = rows[k]!, [y1, w1] = rows[k + 1]!
        const a = [wave(i, w0), y0, depth(i)], b = [wave(i + 1, w0), y0, depth(i + 1)], c = [wave(i + 1, w1), y1, depth(i + 1)], d = [wave(i, w1), y1, depth(i)]
        points.push(...(s < 0 ? [...a, ...b, ...c, ...a, ...c, ...d] : [...a, ...c, ...b, ...a, ...d, ...c]))
      }
      cloth.add(sheet(points), '#c4694a', { at, tone: (p) => 0.9 + 0.08 * Math.sin(p.x * 40) })
      metal.add(block(0.3, 0.07, 0.14), COLOURS.gold, { at: within(at, { x: x + s * (o.half + 0.31), y: 1.27, z: 0.12 }) })
    }
  }
}
