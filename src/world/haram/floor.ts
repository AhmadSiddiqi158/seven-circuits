// The courtyard floor. Its slabs follow the pilgrims' path: ellipses near the Kaaba that open into circles.
import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, MeshLambertMaterial, PlaneGeometry, RingGeometry, SphereGeometry, type ColorRepresentation,
} from 'three'
import type { Vec2 } from '../../types.ts'
import { placed } from '../shared/kit.ts'
import { addCarpet, addLampPost, addPalm } from '../shared/props.ts'
import { block, roundedOutline } from '../shared/shapes.ts'
import { marbleTexture } from '../shared/textures.ts'
import { EXIT, GATE, LINE_ANGLE, RING, ZAMZAM, at } from './layout.ts'
import { COLOURS, type Parts } from './parts.ts'

const FULL = Math.PI * 2
/** t = 0 is the ideal ring and t = 1 a circle of 44 m round the Kaaba. */
const onFloor = (t: number, a: number): Vec2 => ({
  x: (RING.rx + (44 - RING.rx) * t) * Math.cos(a),
  z: RING.z * (1 - t) - (RING.rz + (44 - RING.rz) * t) * Math.sin(a),
})

// Bands of slabs. More slabs go round as the rings grow, so they stay about the same size.
const BANDS = [
  { from: -0.25, to: 0.13, repeat: 14, tint: '#ffffff' }, { from: 0.13, to: 0.36, repeat: 24, tint: '#f0eee8' },
  { from: 0.36, to: 0.66, repeat: 34, tint: '#ffffff' }, { from: 0.66, to: 0.94, repeat: 44, tint: '#f0eee8' },
  { from: 0.94, to: 1.1, repeat: 50, tint: '#e7e3da' },
]
const ACROSS = 5.4 // metres covered by one repeat of the texture

function strip(from: number, to: number, repeat: number, sides: number, tint: ColorRepresentation): BufferGeometry {
  const position: number[] = [], uv: number[] = [], colour: number[] = [], c = new Color(tint)
  const put = (t: number, i: number) => {
    const a = (i / sides) * FULL, p = onFloor(t, a)
    position.push(p.x, 0, p.z)
    uv.push((i / sides) * repeat, (t * 30.5) / ACROSS)
    colour.push(c.r, c.g, c.b)
  }
  for (let i = 0; i < sides; i++) {
    put(from, i); put(to, i); put(to, i + 1)
    put(from, i); put(to, i + 1); put(from, i + 1)
  }
  const shape = new BufferGeometry()
  shape.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  shape.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  shape.setAttribute('color', new BufferAttribute(new Float32Array(colour), 3))
  shape.setAttribute('normal', new BufferAttribute(new Float32Array(position.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3))
  return shape
}

export function addFloor(parts: Parts, merge: (all: BufferGeometry[]) => BufferGeometry): void {
  const { kit, hour, fine, ground, shade, glow, stone, metal, lamps } = parts
  const sides = fine ? 120 : 72
  const bands = BANDS.map((b) => strip(b.from, b.to, b.repeat, sides, b.tint))
  const map = kit.own(marbleTexture({ size: fine ? 1024 : 512, tiles: 6, joint: COLOURS.joint, inlay: COLOURS.inlay }))
  kit.mesh(merge(bands), new MeshLambertMaterial({
    map, vertexColors: true, emissive: '#fff0d6', emissiveMap: map, emissiveIntensity: hour.floorGlow,
  }), { name: 'floor', receive: true })
  for (const b of bands) b.dispose()

  // Faint lines between the bands show the way round.
  const line = (t: number, half: number, colour: string) => {
    const shape = strip(t - half, t + half, 1, 96, colour)
    shape.deleteAttribute('uv')
    ground.add(shape.translate(0, 0.008, 0), colour)
  }
  for (const b of BANDS.slice(1)) line(b.from, 0.005, COLOURS.line)
  for (const t of [0, 0.245, 0.51, 0.8]) line(t, 0.0022, '#d8cfbf')

  addStartLine(parts)
  addCarpets(parts)

  // Paving under the arcade and beyond it.
  ground.add(new RingGeometry(45.4, 64, 72, 1).rotateX(-Math.PI / 2).translate(0, -0.03, 0), '#d9cdb8')
  ground.add(new RingGeometry(63, 260, 48, 3).rotateX(-Math.PI / 2).translate(0, -0.06, 0), '#cbb899')
  for (const z of [62, 66, 70, 74, 78]) ground.add(new PlaneGeometry(26, 0.3).rotateX(-Math.PI / 2).translate(GATE.x, -0.01, z), '#bba888')
  ground.add(new PlaneGeometry(GATE.half * 2, GATE.back - GATE.front + 1).rotateX(-Math.PI / 2).translate(GATE.x, 0.01, (GATE.front + GATE.back) / 2 + 0.3), '#ebe7de')
  ground.add(new PlaneGeometry(EXIT.back - EXIT.front + 1, EXIT.half * 2).rotateX(-Math.PI / 2).translate((EXIT.front + EXIT.back) / 2, 0.01, EXIT.z), '#ebe7de')
  // A quiet border and joints in the gate passage.
  for (const side of [-1, 1]) ground.add(new PlaneGeometry(0.22, GATE.back - GATE.front).rotateX(-Math.PI / 2).translate(GATE.x + side * 2.5, 0.022, (GATE.front + GATE.back) / 2), COLOURS.line)
  for (let z = GATE.front + 1.6; z < GATE.back; z += 1.9) ground.add(new PlaneGeometry(4.8, 0.05).rotateX(-Math.PI / 2).translate(GATE.x, 0.022, z), '#cfc4b1')
  for (const [x, z] of [[-1.5, 66], [9.5, 66], [-1.5, 78], [9.5, 78]] as const) {
    addLampPost(metal, lamps, { x, z }, 5.5, { post: '#6d6a63', glass: '#ffffff' })
    addPalm(stone, { x: x + (x < 0 ? -3 : 3), z: z + 5 }, 7.5, x)
  }

  // Shade gathered at the foot of the arcade and in the passages, and lamp light spilling out after dark.
  const circle = (r: number) => Array.from({ length: 72 }, (_, i) => at((i / 72) * FULL, r))
  shade.fade(circle(45.9), circle(41), 0.2)
  const side = (x0: number, x1: number, z0: number, z1: number) => shade.fade([{ x: x0, z: z0 }, { x: x0, z: z1 }], [{ x: x1, z: z0 }, { x: x1, z: z1 }], 0.34, undefined, false)
  side(GATE.x - GATE.half, GATE.x - 1.4, GATE.front, GATE.back)
  side(GATE.x + GATE.half, GATE.x + 1.4, GATE.front, GATE.back)
  if (hour.lamps > 0) glow.fade(circle(45.6), circle(30), 0.2 * hour.lamps, [1, 0.62, 0.26])
}

function addStartLine({ ground }: Parts): void {
  const from = 8.95, to = 44.7, length = to - from, middle = at(LINE_ANGLE, (from + to) / 2)
  const put = (width: number, y: number, colour: string) =>
    ground.add(new PlaneGeometry(length, width).rotateX(-Math.PI / 2).translate(0, y, 0), colour, { at: { ...middle, turn: LINE_ANGLE } })
  put(0.56, 0.012, '#cfc2aa')
  put(0.3, 0.016, '#4a3f36')
}

/** Curved rows of prayer carpets near the arcade, left open at the gate, the start line, Zamzam and the way to sa'i. */
function addCarpets({ ground, fine }: Parts): void {
  const open = [[-1.76, -1.33], [LINE_ANGLE - 0.09, LINE_ANGLE + 0.09], [-0.17, 0.44]] as const
  const columns = 6, rows = fine ? 3 : 2, step = (columns * 0.8 + 1.2) / 40.4
  for (let a = -Math.PI; a < Math.PI - step / 2; a += FULL / Math.floor(FULL / step)) {
    if (open.some(([from, to]) => a > from - step / 2 && a < to + step / 2)) continue
    const p = at(a, 40.6)
    addCarpet(ground, columns, rows, { field: COLOURS.carpet, line: COLOURS.carpetLine }, placed({ ...p, y: 0.012, turn: Math.PI / 2 + a }))
  }
}

/** Zamzam: four stations with a water drum, taps on both sides and stacked cups. */
export function addZamzam({ solid, metal, shade, stone, lamps }: Parts): void {
  for (const { x, z } of ZAMZAM) {
    const put = (px: number, py: number, pz: number) => ({ at: { x: x + px, y: py, z: z + pz } })
    solid.add(block(1, 0.12, 1), COLOURS.marbleDeep, put(0, 0, 0))
    solid.add(block(0.9, 0.5, 0.9), COLOURS.marble, put(0, 0.12, 0))
    solid.add(block(1, 0.08, 1), COLOURS.marbleTrim, put(0, 0.62, 0))
    // The drum: a pale barrel with one green band and a rounded lid.
    const drum = (r: number, high: number, y: number, colour: string) =>
      stone.add(new CylinderGeometry(r, r, high, 14).translate(0, high / 2, 0), colour, { ...put(0, y, 0) })
    drum(0.31, 0.42, 0.7, '#efe9dc')
    drum(0.32, 0.09, 0.94, '#3f8f77')
    drum(0.33, 0.05, 1.12, COLOURS.silver)
    stone.add(new SphereGeometry(0.3, 14, 4, 0, FULL, 0, Math.PI / 2).scale(1, 0.4, 1), '#efe9dc', put(0, 1.17, 0))
    for (const side of [-1, 1]) {
      metal.add(block(0.14, 0.05, 0.05), COLOURS.silver, put(side * 0.34, 0.84, 0))
      metal.add(block(0.04, 0.08, 0.04), COLOURS.silver, put(side * 0.4, 0.79, 0))
      for (const c of [-0.36, 0.36]) stone.add(new CylinderGeometry(0.075, 0.05, 0.24, 7).translate(0, 0.12, 0), '#fbfdfd', put(side * 0.34, 0.7, c))
      solid.add(block(0.02, 0.3, 0.6), '#7fa7a6', put(side * 0.455, 0.22, 0))
    }
  }
  const middle = { x: ZAMZAM[0]!.x, z: (ZAMZAM[0]!.z + ZAMZAM.at(-1)!.z) / 2 }
  // A light frame over the row carries its sign.
  for (const side of [-1, 1]) metal.add(block(0.1, 3, 0.1), COLOURS.brass, { at: { x: middle.x, z: middle.z + side * 3.3 } })
  metal.add(block(0.14, 0.12, 6.9), COLOURS.brass, { at: { x: middle.x, y: 3, z: middle.z } })
  lamps.add(block(0.08, 0.05, 5.8), '#ffffff', { at: { x: middle.x, y: 2.95, z: middle.z } })
  shade.fade(roundedOutline(0.5, 2.9, 0.01, 3, middle), roundedOutline(0.5, 2.9, 1.2, 3, middle), 0.36)
}
