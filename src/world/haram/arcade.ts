// The two-storey arcade round the courtyard, the gate and the arch to sa'i.
import {
  BufferAttribute, BufferGeometry, CylinderGeometry, MeshBasicMaterial, PlaneGeometry,
  type Matrix4, type Vector3,
} from 'three'
import { Batch, placed } from '../shared/kit.ts'
import { addLantern, addRopePosts } from '../shared/props.ts'
import {
  addColumn, addDome, addMerlons, addVoussoirs, archCurve, archPanel, archWall, block, within, type Opening,
} from '../shared/shapes.ts'
import { BAYS, EXIT, GATE, LINE_ANGLE, at, bayDistance, facingCentre } from './layout.ts'
import { COLOURS, buildingStone, type Parts } from './parts.ts'

const WIDTH = 7.22            // of the drawn bay; each one is stretched a little to fit its place
const FLOOR_2 = 7.3, TOP = 13.2
const LOWER: Opening = { half: 2.65, spring: 3.7, rise: 2.7 }
const UPPER: Opening[] = [-1.62, 1.62].map((x) => ({ x, half: 1.15, bottom: 8.6, spring: 10.4, rise: 1.45 }))
const STONES: [string, string] = ['#f1e6d3', COLOURS.warm]
const DEPTH = 5.4

/** Painted light inside a covered room: bright near the lamps, darker into the corners and behind the piers. */
const roomTone = (low: number, high: number) => (p: Vector3): number => {
  const h = (p.y - low) / (high - low)
  return 0.42 + 0.58 * Math.max(0, 1 - Math.abs(h - 0.5) * 1.5)
}

export function addArcade(parts: Parts): void {
  const { kit, hour, fine } = parts
  const segments = fine ? 6 : 4, sides = fine ? 7 : 5
  const stone = new Batch(), room = new Batch(), glass = new Batch()
  const skip = (n: Vector3) => n.z < -0.9       // the back of a bay is never seen

  stone.add(archWall(WIDTH, 0, FLOOR_2, 0.8, [LOWER], segments), COLOURS.marble, { skip, tone: (p) => 0.86 + 0.14 * Math.min(1, p.y / 3) })
  stone.add(archWall(WIDTH, FLOOR_2, TOP, 0.6, UPPER, Math.max(3, segments - 2)), COLOURS.marble, { skip })
  addVoussoirs(stone, LOWER, segments, 0.55, 0.09, STONES)
  for (const o of UPPER) addVoussoirs(stone, o, Math.max(3, segments - 3), 0.3, 0.07, STONES, undefined, false)
  addColumn(stone, { x: -WIDTH / 2, z: 0.12 }, LOWER.spring, 0.34, { shaft: '#e9e4da', trim: COLOURS.marbleDeep }, sides)
  stone.add(block(0.5, FLOOR_2 - LOWER.spring, 0.24), COLOURS.marbleTrim, { skip, at: { x: -WIDTH / 2, y: LOWER.spring, z: 0.12 } })
  stone.add(new CylinderGeometry(0.14, 0.16, 1.8, 6, 1, true).translate(0, 9.5, 0.1), COLOURS.marbleTrim)
  // Cornices and the top of the wall.
  stone.add(block(WIDTH, 0.28, 0.5), COLOURS.marbleTrim, { skip, at: { y: FLOOR_2 - 0.25, z: 0.05 } })
  stone.add(block(WIDTH, 0.16, 0.8), COLOURS.marbleDeep, { skip, at: { y: FLOOR_2 + 0.03, z: 0.05 } })
  stone.add(block(WIDTH, 0.3, 0.7), COLOURS.marbleTrim, { skip, at: { y: TOP - 0.1, z: 0 } })
  addMerlons(stone, WIDTH, fine ? 6 : 3, 0.85, 0.3, COLOURS.marble, placed({ y: TOP + 0.2, z: 0.1 }))
  // Low marble screens close the arches, so the edge of the courtyard is a real thing.
  stone.add(block(LOWER.half * 2, 0.95, 0.16), '#e6ddcd', { skip, at: { z: -0.35 } })
  stone.add(block(LOWER.half * 2, 0.12, 0.3), COLOURS.marbleDeep, { skip, at: { y: 0.95, z: -0.35 } })
  for (const o of UPPER) stone.add(block(o.half * 2, 0.75, 0.12), '#e6ddcd', { skip, at: { x: o.x, y: 8.3, z: -0.25 } })
  // Roof behind the wall, with one shallow dome over each bay.
  stone.add(new PlaneGeometry(WIDTH + 1, DEPTH).rotateX(-Math.PI / 2).translate(0, TOP, -DEPTH / 2), COLOURS.marbleDeep)
  addDome(stone, 2.35, { drum: COLOURS.marbleTrim, dome: COLOURS.dome, tip: COLOURS.gold }, fine ? 12 : 8, placed({ y: TOP, z: -DEPTH / 2 - 0.2 }))

  // Rooms behind the arches: back walls with a niche, and ceilings.
  const back = WIDTH + 1.4
  for (const [low, high] of [[0, FLOOR_2 - 0.3], [FLOOR_2 + 0.2, TOP]] as const) {
    room.add(new PlaneGeometry(back, high - low, 4, 4).translate(0, (low + high) / 2, -DEPTH), '#e6d6ba', {
      tone: (p) => roomTone(low, high)(p) * (1 - 0.3 * Math.min(1, Math.abs(p.x) / (back / 2))),
    })
    room.add(new PlaneGeometry(back, DEPTH - 0.7).rotateX(Math.PI / 2).translate(0, high, -DEPTH / 2 - 0.35), '#b79d78', { tone: () => 0.62 })
  }
  room.add(archPanel({ half: 1.25, spring: 2.6, rise: 1.4 }, 5).translate(0, 0, -DEPTH + 0.06), '#8d7554', { tone: (p) => 0.6 + 0.12 * p.y })
  room.add(archPanel({ half: 1.0, spring: 2.5, rise: 1.15 }, 5).translate(0, 0, -DEPTH + 0.1), '#6d5a42', { tone: (p) => 0.55 + 0.12 * p.y })
  room.add(new PlaneGeometry(back, DEPTH - 0.8).rotateX(-Math.PI / 2).translate(0, 0.03, -DEPTH / 2 - 0.4), '#c7b391', { tone: () => 0.6 })
  addLantern(room, glass, 0.62, { frame: COLOURS.goldDeep, glass: '#ffffff' }, placed({ y: 4.7, z: -0.5 }))
  for (const o of UPPER) addLantern(room, glass, 0.4, { frame: COLOURS.goldDeep, glass: '#ffffff' }, placed({ x: o.x, y: 10.9, z: -0.7 }), 4)

  const spots = BAYS.map((bay) => {
    const d = bayDistance(bay), p = at(bay.angle, d)
    return placed({ ...p, turn: facingCentre(bay.angle), scale: [bay.width / WIDTH, 1, 1] })
  })
  kit.instances(stone, buildingStone(hour), spots, { name: 'arcade' })
  kit.instances(room, new MeshBasicMaterial({ vertexColors: true, color: hour.interior }), spots, { name: 'arcade-rooms' })
  kit.instances(glass, new MeshBasicMaterial({ vertexColors: true, color: hour.lampGlass }), spots, { name: 'arcade-lamps' })
}

type Portal = { opening: Opening; width: number; height: number; depth: number; segments: number; lanterns: number[] }

/** A tall doorway block with a vaulted passage through it. Its front is at local z = 0 and it runs back to -depth. */
function addPortal({ stone, interior, metal, lamps }: Parts, p: Portal, spot: Matrix4): void {
  const { opening: o, width, height, depth, segments } = p
  const top = o.spring + o.rise
  stone.add(archWall(width, 0, height, depth, [o], segments), COLOURS.marble, { at: spot, tone: (v) => 0.88 + 0.12 * Math.min(1, v.y / 4) })
  for (const [z, turn] of [[0, 0], [-depth, Math.PI]] as const) {
    const face = within(spot, { z, turn })
    addVoussoirs(stone, o, segments, 0.75, 0.16, STONES, face)
    // A raised rectangle round the arch, and a plain frieze above it.
    const w = o.half * 2 + 2.3, side = w / 2
    for (const x of [-side, side]) stone.add(block(0.34, top + 1.5, 0.22), COLOURS.marbleTrim, { at: within(face, { x, z: 0.08 }) })
    stone.add(block(w + 0.34, 0.34, 0.24), COLOURS.marbleTrim, { at: within(face, { y: top + 1.4, z: 0.08 }) })
    stone.add(block(width + 0.5, 0.4, 0.9), COLOURS.marbleTrim, { at: within(face, { y: height - 1.3 }) })
    stone.add(block(width + 0.2, 0.2, 0.7), COLOURS.marbleDeep, { at: within(face, { y: height - 1.6 }) })
    const lozenges = Math.floor(width / 1.1)
    for (let i = 0; i < lozenges; i++) {
      const tile = new CylinderGeometry(0.4, 0.4, 0.1, 4).rotateX(Math.PI / 2)
      stone.add(tile, i % 2 ? '#8fa9a4' : COLOURS.warm, { at: within(face, { x: (i + 0.5 - lozenges / 2) * 1.1, y: height - 2.4, z: 0.04 }) })
    }
    addMerlons(stone, width, Math.round(width / 1.2), 1, 0.36, COLOURS.marble, within(face, { y: height, z: -0.3 }))
    for (const x of [-1, 1]) {
      addColumn(stone, { x: x * (o.half + 0.42), z: 0.3 }, o.spring, 0.36, { shaft: '#dfe3e0', trim: COLOURS.marbleDeep }, 10, face)
    }
  }

  // The vault: walls and ceiling follow the arch, with a rib every few metres.
  const line = [{ x: -o.half, y: 0 }, { x: -o.half, y: o.spring / 2 }, ...archCurve(o, segments), { x: o.half, y: o.spring / 2 }, { x: o.half, y: 0 }]
  const inset = 0.04, steps = Math.max(2, Math.round(depth / 1.6)), points: number[] = []
  const inner = line.map((q) => ({ x: q.x * (1 - inset / o.half), y: q.y > o.spring ? q.y - inset : q.y }))
  for (let s = 0; s < steps; s++) {
    const z0 = -(depth * s) / steps, z1 = -(depth * (s + 1)) / steps
    for (let i = 0; i + 1 < inner.length; i++) {
      const a = inner[i]!, b = inner[i + 1]!
      points.push(a.x, a.y, z0, a.x, a.y, z1, b.x, b.y, z1, a.x, a.y, z0, b.x, b.y, z1, b.x, b.y, z0)
    }
  }
  const vault = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  const near = (z: number) => Math.min(...p.lanterns.map((l) => Math.abs(z + l)))
  interior.add(vault, '#f0e4cf', {
    at: spot,
    tone: (v, n) => (0.76 + 0.2 * Math.min(1, v.y / 3)) * (1.05 - 0.05 * near(v.z)) * (1 - 0.22 * Math.max(0, -n.y)),
  })
  const ribs = p.lanterns.flatMap((l) => [l - 1.6, l + 1.6]).filter((z, i, all) => z > 0.5 && z < depth - 0.5 && all.indexOf(z) === i)
  for (const z of ribs) {
    addVoussoirs(interior, { ...o, half: o.half - 0.24, rise: o.rise - 0.24 }, segments, 0.3, 0.45, ['#f1e5cf', '#cfa484'], within(spot, { z: -z }))
    for (const x of [-1, 1]) interior.add(block(0.24, o.spring, 0.45), '#e6d8bf', { at: within(spot, { x: x * (o.half - 0.12), z: -z + 0.225 }), tone: (v) => 0.75 + 0.05 * v.y })
  }
  // Lanterns hang in pairs to the sides, so nothing covers the view through the arch.
  for (const l of p.lanterns) {
    for (const x of [-0.68, 0.68]) {
      const y = o.spring + 0.2
      addLantern(metal, lamps, 0.8, { frame: COLOURS.gold, glass: '#ffffff' }, within(spot, { x: x * o.half, y, z: -l }))
      metal.add(new CylinderGeometry(0.02, 0.02, 2.4, 4, 1, true), COLOURS.goldDeep, { at: within(spot, { x: x * o.half, y: y + 1.7, z: -l }) })
    }
  }
}

export function addPortals(parts: Parts): void {
  const { stone, interior, metal, fine } = parts
  const segments = fine ? 10 : 6
  const gate: Portal = {
    opening: { half: GATE.half, spring: GATE.spring, rise: GATE.rise }, width: (GATE.half + GATE.wall) * 2, height: GATE.height,
    depth: GATE.back - GATE.front, segments, lanterns: [3.2, 9.6],
  }
  addPortal(parts, gate, placed({ x: GATE.x, z: GATE.front, turn: Math.PI }))
  addRopePosts(metal, stone, [-3.7, -1.25, 1.25, 3.7].map((x) => ({ x: GATE.x + x, z: GATE.back - 0.15 })), { post: COLOURS.brass, rope: COLOURS.rope })

  const exit: Portal = {
    opening: { half: EXIT.half, spring: EXIT.spring, rise: EXIT.rise }, width: (EXIT.half + EXIT.wall) * 2, height: EXIT.height,
    depth: EXIT.back - EXIT.front, segments, lanterns: [3.2],
  }
  const spot = placed({ x: EXIT.front, z: EXIT.z, turn: -Math.PI / 2 })
  addPortal(parts, exit, spot)
  // The far end is closed by tall doors: the way on is another place.
  const o = exit.opening, end = -exit.depth + 0.35
  interior.add(archPanel(o, segments), '#7b5a3b', { at: within(spot, { z: end }), tone: (v) => 0.75 + 0.06 * v.y })
  for (const x of [-1, 1]) {
    interior.add(block(o.half - 0.2, o.spring - 0.2, 0.08), '#93704a', { at: within(spot, { x: x * (o.half / 2), y: 0.1, z: end }) })
    for (let i = 0; i < 3; i++) {
      interior.add(block(o.half - 0.9, 1, 0.1), '#7b5a3b', { at: within(spot, { x: x * (o.half / 2), y: 0.4 + i * 1.22, z: end + 0.02 }) })
      interior.add(block(o.half - 1.15, 0.76, 0.1), '#a8845a', { at: within(spot, { x: x * (o.half / 2), y: 0.52 + i * 1.22, z: end + 0.04 }) })
    }
  }
}

/** The green light where the start line meets the arcade. It is lit at every hour, as a guide from anywhere on the ring. */
export function addGreenLight({ stone, lamps, glow, hour }: Parts): void {
  const spot = at(LINE_ANGLE, 45.25), turn = facingCentre(LINE_ANGLE)
  const put = (y: number, z = 0) => ({ at: within(placed({ ...spot, turn }), { y, z }) })
  stone.add(block(1.5, 0.5, 0.9), COLOURS.marbleDeep, put(0))
  stone.add(block(1.15, 6.9, 0.6), COLOURS.marble, put(0.5))
  stone.add(block(1.5, 0.35, 0.9), COLOURS.marbleTrim, put(7.4))
  stone.add(block(0.8, 4.7, 0.08), '#4b5a55', put(2.1, 0.32))
  // Lamp glass takes its colour from the hour, so this one is brightened to stay green.
  lamps.add(block(0.46, 4.3, 0.16), '#35c481', put(2.3, 0.36))
  const from = at(LINE_ANGLE, 44.7)
  const circle = (r: number) => Array.from({ length: 20 }, (_, i) => ({ x: from.x + Math.cos((i / 20) * 6.2832) * r, z: from.z - Math.sin((i / 20) * 6.2832) * r }))
  glow.fade(circle(0.01), circle(4), 0.25 + 0.3 * hour.lamps, [0.18, 0.75, 0.42])
}
