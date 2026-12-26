// Two small service rooms with open fronts: the sacrifice office and the hair room.
import { BoxGeometry, CylinderGeometry, MeshBasicMaterial, PlaneGeometry, SphereGeometry, type Matrix4 } from 'three'
import { Batch, placed } from '../shared/kit.ts'
import { addPool, type Scenery } from '../shared/scenery.ts'
import { block, roundedOutline, within } from '../shared/shapes.ts'
import { signSheet } from '../shared/textures.ts'
import { clothWall } from '../shared/tents.ts'

const OFFICE = { x: -15, z: 12.4, width: 7, depth: 2.4 }
const HAIR = { x: 15, z: 12.4, width: 6, depth: 2.4 }
type Room = typeof OFFICE
type Colours = { wall: string; inside: string; trim: string; front: string; awning: [string, string] }
const HIGH = 3

/** Walls, roof and floor. In its own space the middle is at 0, 0 and the open front at z = depth / 2. */
function addRoom({ things, walls, room, lamps, metal, shade, ground }: Scenery, { x, z, width, depth }: Room, c: Colours): Matrix4 {
  const at = placed({ x, z }), w = width / 2, d = depth / 2, t = 0.16
  const put = (local: Parameters<typeof within>[1] = {}) => ({ at: within(at, local) })
  const rise = (p: { y: number }) => 0.86 + 0.14 * Math.min(1, p.y / 1.6)
  for (const side of [-1, 1]) things.add(block(t, HIGH, depth), c.wall, { ...put({ x: side * (w - t / 2) }), tone: rise })
  things.add(block(width, HIGH, t), c.wall, { ...put({ z: -d + t / 2 }), tone: rise })
  // Roof slab, sign board and a striped awning in front.
  things.add(block(width + 0.3, 0.16, depth + 0.3), c.trim, put({ y: HIGH }))
  walls.add(block(width, 0.86, 0.2), c.front, put({ y: HIGH + 0.16, z: d - 0.1 }))
  walls.add(block(width + 0.12, 0.08, 0.32), c.trim, put({ y: HIGH + 1.02, z: d - 0.1 }))
  walls.add(block(width - 0.2, 0.5, depth - 0.4), c.wall, put({ y: HIGH + 0.16, z: -0.1 }))
  const stripes = Math.round(width / 0.5), step = width / stripes
  for (let i = 0; i < stripes; i++) {
    const colour = c.awning[i % 2]!, sx = -w + (i + 0.5) * step
    walls.add(block(step, 0.035, 0.78), colour, put({ x: sx, y: HIGH - 0.24, z: d + 0.34, tilt: 0.36 }))
    walls.add(block(step, 0.17, 0.03), colour, put({ x: sx, y: HIGH - 0.53, z: d + 0.71 }))
  }
  // Inside, painted as if lit by the lamp strip under the roof.
  const lit = (p: { y: number }) => 0.72 + 0.28 * Math.min(1, p.y / 2.4)
  room.add(new PlaneGeometry(width - t * 2, HIGH).translate(0, HIGH / 2, -d + t + 0.01), c.inside, { ...put(), tone: lit })
  for (const side of [-1, 1]) {
    room.add(new PlaneGeometry(depth - t, HIGH).translate(0, HIGH / 2, 0), c.inside, { ...put({ x: side * (w - t - 0.01), z: t / 2, turn: -side * Math.PI / 2 }), tone: (p) => lit(p) * 0.92 })
  }
  room.add(new PlaneGeometry(width - t * 2, depth - t).rotateX(-Math.PI / 2), '#cdbb9f', put({ y: 0.03, z: t / 2 }))
  room.add(new PlaneGeometry(width - t * 2, depth - t).rotateX(Math.PI / 2), c.inside, { ...put({ y: HIGH - 0.02, z: t / 2 }), tone: () => 0.8 })
  metal.add(block(width * 0.8, 0.1, 0.16), '#8b9490', put({ y: HIGH - 0.14, z: 0.3 }))
  lamps.add(block(width * 0.78, 0.04, 0.12), '#ffffff', put({ y: HIGH - 0.18, z: 0.3 }))
  shade.fade(roundedOutline(w, d, 0.01, 3, { x, z }), roundedOutline(w, d, 1.1, 3, { x, z }), 0.4)
  // A mat of another colour marks where to stand.
  const lay = (lw: number, ld: number, y: number, colour: string) => ground.add(new PlaneGeometry(lw, ld).rotateX(-Math.PI / 2), colour, put({ y, z: d + 1.75 }))
  lay(4.4, 2.7, 0.016, c.trim)
  lay(4.2, 2.5, 0.026, c.front)
  return at
}

/** A closed food box: white, with a lid that overlaps it. */
function addBox(batch: Batch, lid: string, at: Matrix4): void {
  batch.add(block(0.4, 0.2, 0.3), '#fbf8f1', { at, tone: (p) => 0.86 + 0.7 * p.y })
  batch.add(block(0.44, 0.07, 0.34), lid, { at: within(at, { y: 0.19 }) })
}
const LIDS = ['#2c7a5b', '#e0a53d', '#2c7a5b', '#c96b45'] as const

export function addOffice(scenery: Scenery): void {
  const { things, room, metal } = scenery
  const at = addRoom(scenery, OFFICE, { wall: '#f1ece1', inside: '#f3ead9', trim: '#c9b592', front: '#2a6a55', awning: ['#f7f5ef', '#3b8267'] })
  const put = (local: Parameters<typeof within>[1]) => ({ at: within(at, local) })
  // The counter closes the whole front.
  things.add(block(6.7, 0.94, 0.5), '#d9c3a0', { ...put({ z: 0.94 }), tone: (p) => 0.84 + 0.17 * p.y })
  for (let i = 0; i < 9; i++) things.add(block(0.62, 0.66, 0.04), '#2f7560', put({ x: -2.92 + i * 0.73, y: 0.14, z: 1.18 }))
  things.add(block(6.7, 0.07, 0.6), '#a77b4c', put({ y: 0.94, z: 0.9 }))
  // On it: a pad of slips, a pen in a stand, a small plant and boxes ready to carry.
  things.add(block(0.34, 0.03, 0.24), '#fdfcf8', put({ x: 0.15, y: 1.01, z: 0.96, turn: 0.15 }))
  things.add(block(0.34, 0.012, 0.07), '#2c7a5b', put({ x: 0.135, y: 1.04, z: 0.875, turn: 0.15 }))
  metal.add(new CylinderGeometry(0.045, 0.05, 0.11, 8).translate(0, 0.055, 0), '#7b8a86', put({ x: 0.5, y: 1.01, z: 0.92 }))
  for (const r of [-0.25, 0.2]) metal.add(new CylinderGeometry(0.01, 0.01, 0.2, 4).translate(0, 0.14, 0), '#22406b', put({ x: 0.5, y: 1.02, z: 0.92, roll: r }))
  things.add(new CylinderGeometry(0.13, 0.1, 0.2, 8).translate(0, 0.1, 0), '#c96b45', put({ x: -2.95, y: 1.01, z: 0.92 }))
  things.add(new SphereGeometry(0.2, 7, 5).translate(0, 0.32, 0), '#5f8c53', put({ x: -2.95, y: 1.01, z: 0.92 }))
  for (const [i, [x, y]] of ([[1.75, 0], [2.3, 0], [2.85, 0], [2.02, 0.27], [2.58, 0.27]] as const).entries()) {
    addBox(things, LIDS[i % 4]!, within(at, { x, y: 1.01 + y, z: 0.9 }))
  }
  // Shelves along the back wall, with a gap in the middle for a plain notice.
  for (const side of [-1, 1]) {
    const x = side * 1.98
    for (const y of [0.55, 1.1, 1.65, 2.2]) {
      room.add(block(2.5, 0.05, 0.42), '#b08a5c', put({ x, y, z: -0.8 }))
      for (let i = 0; i < 5; i++) addBox(room, LIDS[(i + Math.round(y * 2) + (side > 0 ? 1 : 0)) % 4]!, within(at, { x: x - 0.98 + i * 0.49, y: y + 0.05, z: -0.8 }))
    }
    for (const end of [-1.25, 1.25]) room.add(block(0.06, 2.55, 0.42), '#9a764c', put({ x: x + end, z: -0.8 }))
  }
  room.add(block(1, 0.78, 0.04), '#9a764c', put({ y: 1.35, z: -1 }))
  room.add(block(0.92, 0.7, 0.05), '#fdfaf2', put({ y: 1.39, z: -0.99 }))
  for (const [i, w] of [0.62, 0.7, 0.54].entries()) room.add(block(w, 0.05, 0.05), '#a9b5ae', put({ x: -0.36 + w / 2, y: 1.88 - i * 0.14, z: -0.98 }))
  room.add(new CylinderGeometry(0.09, 0.09, 0.05, 14).rotateX(Math.PI / 2), '#2c7a5b', put({ x: 0.27, y: 1.5, z: -0.96 }))
  addPool(scenery, { x: OFFICE.x, z: OFFICE.z + 2.6 }, 5, 0.34)
}

export function addHairRoom(scenery: Scenery): void {
  const { things, room, metal, cloth } = scenery
  const at = addRoom(scenery, HAIR, { wall: '#f1e8da', inside: '#dfeae6', trim: '#c9b592', front: '#2f6478', awning: ['#f7f5ef', '#4d8497'] })
  const put = (local: Parameters<typeof within>[1]) => ({ at: within(at, local) })
  // A low front with a wooden top. The chairs stand behind it.
  things.add(block(5.7, 0.5, 0.14), '#e7dcc7', put({ z: 1.12 }))
  for (let i = 0; i < 8; i++) things.add(block(0.56, 0.32, 0.03), '#4d8497', put({ x: -2.47 + i * 0.706, y: 0.09, z: 1.185 }))
  things.add(block(5.7, 0.06, 0.24), '#a77b4c', put({ y: 0.5, z: 1.1 }))

  for (const x of [-1.95, -0.35]) {
    // Mirror: a pale sheet in a frame, with no reflection.
    room.add(block(1.02, 1.32, 0.05), '#a77b4c', put({ x, y: 1.05, z: -1 }))
    room.add(new PlaneGeometry(0.88, 1.18), '#bfd6dd', { ...put({ x, y: 1.71, z: -0.965 }), tone: (p) => 0.98 + 0.12 * p.y + 0.1 * p.x })
    for (const [dx, wide] of [[-0.16, 0.12], [0.06, 0.05]] as const) {
      room.add(new PlaneGeometry(wide, 1), '#e4f0f2', put({ x: x + dx, y: 1.71, z: -0.96, roll: -0.5 }))
    }
    room.add(block(1.2, 0.05, 0.3), '#a77b4c', put({ x, y: 0.9, z: -0.86 }))
    // On the shelf: folded towels, a comb jar and a spray bottle.
    for (let i = 0; i < 3; i++) room.add(block(0.26, 0.055, 0.2), i % 2 ? '#cfe0dc' : '#ffffff', put({ x: x - 0.4, y: 0.95 + i * 0.058, z: -0.86 }))
    room.add(new CylinderGeometry(0.045, 0.045, 0.15, 8).translate(0, 0.075, 0), '#7fb3c0', put({ x: x + 0.24, y: 0.95, z: -0.86 }))
    room.add(new CylinderGeometry(0.05, 0.05, 0.14, 8).translate(0, 0.07, 0), '#e0a53d', put({ x: x + 0.44, y: 0.95, z: -0.86 }))
    room.add(new CylinderGeometry(0.02, 0.035, 0.07, 6).translate(0, 0.175, 0), '#f3f0e8', put({ x: x + 0.44, y: 0.95, z: -0.86 }))
    addChair(things, metal, within(at, { x, z: 0.12, turn: Math.PI }))
  }

  // The women's side: a folding screen of three leaves, and a curtain behind it.
  for (let i = 0; i < 3; i++) {
    const x = 1.1 + i * 0.56, turn = i % 2 ? 0.34 : -0.34
    things.add(block(0.58, 1.86, 0.05), '#9a764c', put({ x, y: 0.05, z: 0.72, turn }))
    for (const side of [-1, 1]) things.add(block(0.46, 1.66, 0.012), '#ead9c4', { ...put({ x, y: 0.16, z: 0.72, turn }), at: within(at, { x: x + Math.sin(turn) * side * 0.032, y: 0.16, z: 0.72 + Math.cos(turn) * side * 0.032, turn }) })
    for (const y of [0.5, 0.95]) things.add(new BoxGeometry(0.17, 0.17, 0.012), '#8a5a7a', { at: within(at, { x: x + Math.sin(turn) * 0.042, y, z: 0.72 + Math.cos(turn) * 0.042, turn, roll: Math.PI / 4 }) })
  }
  cloth.add(clothWall(2.1, 2.5, 7, 0.1), '#8a5a7a', { ...put({ x: 1.78, y: 0.2, z: 0.3 }), tone: (p) => 0.86 + 0.09 * p.y + (p.z < -0.05 ? -0.14 : 0) })
  metal.add(new CylinderGeometry(0.025, 0.025, 2.2, 6).rotateZ(Math.PI / 2), '#c49b4a', put({ x: 1.78, y: 2.72, z: 0.27 }))
  addPool(scenery, { x: HAIR.x, z: HAIR.z + 2.6 }, 5, 0.34)
}

/** A barber's chair on one foot, facing +z in its own space. */
function addChair(things: Batch, metal: Batch, at: Matrix4): void {
  const leather = '#8e3b3f', put = (local: Parameters<typeof within>[1]) => ({ at: within(at, local) })
  metal.add(new CylinderGeometry(0.28, 0.32, 0.06, 12).translate(0, 0.03, 0), '#a9b2b4', put({}))
  metal.add(new CylinderGeometry(0.06, 0.08, 0.42, 8).translate(0, 0.25, 0), '#c6cdce', put({}))
  things.add(block(0.62, 0.15, 0.6), leather, put({ y: 0.46 }))
  things.add(block(0.58, 0.72, 0.13), leather, { ...put({ y: 0.58, z: -0.3, tilt: -0.14 }), tone: (p) => 0.9 + 0.2 * p.y })
  things.add(block(0.34, 0.2, 0.1), leather, put({ y: 1.33, z: -0.41, tilt: -0.14 }))
  for (const side of [-1, 1]) {
    things.add(block(0.09, 0.06, 0.5), '#3e3a3a', put({ x: side * 0.34, y: 0.78, z: 0.02 }))
    metal.add(block(0.05, 0.3, 0.05), '#c6cdce', put({ x: side * 0.34, y: 0.5, z: 0.16 }))
  }
  metal.add(block(0.44, 0.04, 0.2), '#c6cdce', put({ y: 0.2, z: 0.42 }))
}

export function addRoomSigns({ kit }: Scenery): void {
  const sheet = signSheet([{ text: 'Sacrifice appointments', ink: '#fbfaf4' }, { text: 'Hair', ink: '#fbfaf4' }, { text: 'Women', ink: '#fbfaf4', board: '#8a5a7a', edge: '#e6cfae' }])
  kit.own(sheet.texture)
  const signs = new Batch(true)
  const y = HIGH + 0.59, front = OFFICE.z + OFFICE.depth / 2 + 0.02
  signs.add(sheet.plane(0, 5.2), '#ffffff', { at: { x: OFFICE.x, y, z: front } })
  signs.add(sheet.plane(1, 3.4), '#ffffff', { at: { x: HAIR.x, y, z: front } })
  signs.add(sheet.plane(2, 1.2), '#ffffff', { at: { x: HAIR.x + 1.66, y: 1.5, z: HAIR.z + 0.9 } })
  kit.mesh(signs, new MeshBasicMaterial({ map: sheet.texture, vertexColors: true, transparent: true, alphaTest: 0.05 }), { name: 'signs', order: 3 })
}
