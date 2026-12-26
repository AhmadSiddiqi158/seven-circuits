// What stands about on open land: the bus, trees, shade roofs, far tents, mats and bags.
import {
  BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry, PlaneGeometry, Shape, SphereGeometry, Vector3,
  type ColorRepresentation, type Matrix4,
} from 'three'
import type { Vec2 } from '../../types.ts'
import { Batch, placed } from './kit.ts'
import { noise } from './land.ts'
import type { Outdoors } from './outdoors.ts'
import { block, roundedOutline, within } from './shapes.ts'

export type BusColours = { body: ColorRepresentation; band: ColorRepresentation }
/** 10 x 2.5 x 3 m, along x. The front is at -x and the doors are on its -z side. It carries no lettering. */
export function addBus({ things, metal, lamps, shade, hour }: Outdoors, spot: Vec2, turn: number, { body, band }: BusColours): void {
  const at = (local: Parameters<typeof placed>[0] = {}) => ({ at: within(placed({ ...spot, turn }), local) })
  const profile = (half: number, bottom: number, top: number, round: number) => {
    const s = new Shape()
    s.moveTo(-half, bottom)
    s.lineTo(half, bottom)
    s.lineTo(half, top - round)
    for (let i = 1; i <= 3; i++) s.lineTo(half - round + round * Math.cos((i / 3) * Math.PI / 2), top - round + round * Math.sin((i / 3) * Math.PI / 2))
    for (let i = 0; i <= 3; i++) s.lineTo(-half + round - round * Math.sin((i / 3) * Math.PI / 2), top - round + round * Math.cos((i / 3) * Math.PI / 2))
    s.closePath()
    return s
  }
  const along = (shape: Shape, length: number) => new ExtrudeGeometry(shape, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2).rotateY(Math.PI / 2)
  metal.add(along(profile(1.24, 0.42, 2.98, 0.34), 9.8), body, { ...at(), tone: (p) => 0.86 + 0.14 * Math.min(1, p.y / 1.6) })
  metal.add(block(9.86, 0.26, 2.52), band, at({ y: 0.98 }))
  metal.add(block(9.86, 0.07, 2.52), band, at({ y: 1.32 }))
  things.add(block(9.6, 0.3, 2.3), '#3a3b3f', at({ y: 0.24 }))
  things.add(block(3.2, 0.22, 1.7), '#d9d6cf', at({ x: 1.6, y: 2.95 }))
  const lit = hour.lamps > 0.6, glass = '#33434f', windows = lit ? lamps : metal
  const pane = (w: number, h: number, local: Parameters<typeof placed>[0], bright = 1) =>
    windows.add(new PlaneGeometry(w, h), lit ? '#e2a55c' : glass, { ...at(local), tone: (p) => (lit ? bright * (0.66 + 0.3 * (p.y / h)) : 0.9 + 0.5 * (p.y / h)) })
  // Windows down both sides, with the doors near the front on one of them.
  for (const side of [-1, 1]) {
    metal.add(new PlaneGeometry(9.1, 1.02), '#20282f', at({ y: 1.98, z: side * 1.252, turn: side > 0 ? 0 : Math.PI }))
    for (let i = 0; i < 7; i++) {
      const x = -3.35 + i * 1.22
      if (side < 0 && i === 0) continue
      pane(1.1, 0.86, { x, y: 1.98, z: side * 1.262, turn: side > 0 ? 0 : Math.PI }, 0.82 + 0.18 * Math.sin(i * 2.3 + side))
    }
    // Wheels under dark arches.
    for (const x of [-3, 2.5, 3.65]) {
      things.add(new CylinderGeometry(0.6, 0.6, 0.06, 14).rotateX(Math.PI / 2), '#26272b', at({ x, y: 0.56, z: side * 1.235 }))
      things.add(new CylinderGeometry(0.47, 0.47, 0.3, 14).rotateX(Math.PI / 2), '#1c1c20', at({ x, y: 0.47, z: side * 1.13 }))
      metal.add(new CylinderGeometry(0.24, 0.24, 0.06, 10).rotateX(Math.PI / 2), '#b9bcc0', at({ x, y: 0.47, z: side * 1.28 }))
    }
    // Lights in the four corners and a mirror.
    lamps.add(new PlaneGeometry(0.34, 0.2), '#fff8e6', at({ x: -4.93, y: 0.72, z: side * 0.9, turn: -Math.PI / 2 }))
    lamps.add(new PlaneGeometry(0.22, 0.34), '#c23b32', at({ x: 4.93, y: 0.86, z: side * 1.02, turn: Math.PI / 2 }))
    things.add(block(0.12, 0.42, 0.22), '#2b2d31', at({ x: -5.02, y: 1.8, z: side * 1.42 }))
    things.add(block(0.05, 0.05, 0.4), '#2b2d31', at({ x: -4.95, y: 2.2, z: side * 1.3 }))
  }
  for (const [x, w] of [[-4.15, 0.55], [-3.55, 0.55]] as const) {
    metal.add(new PlaneGeometry(w + 0.04, 2.02), '#2b3137', at({ x, y: 1.46, z: -1.262, turn: Math.PI }))
    pane(w - 0.1, 1.72, { x, y: 1.5, z: -1.272, turn: Math.PI })
  }
  things.add(block(1.3, 0.08, 0.32), '#7b7d80', at({ x: -3.85, y: 0.3, z: -1.3 }))
  pane(2.14, 1.2, { x: -4.915, y: 1.92, turn: -Math.PI / 2 }, 0.8)
  pane(1.7, 0.7, { x: 4.915, y: 2.15, turn: Math.PI / 2 }, 0.7)
  things.add(block(0.14, 0.24, 2.4), '#3a3b3f', at({ x: -4.95, y: 0.36 }))
  things.add(block(0.14, 0.24, 2.4), '#3a3b3f', at({ x: 4.95, y: 0.36 }))
  const flat = turn === 0 || Math.abs(Math.abs(turn) - Math.PI) < 0.01
  const outline = (grow: number) => roundedOutline(flat ? 4.8 : 1.1, flat ? 1.1 : 4.8, grow, 4, spot)
  shade.fade(outline(0.02), outline(1.3), 0.5)
}

export type TreeColours = { bark: ColorRepresentation; leaf: ColorRepresentation; under: ColorRepresentation }
export const ACACIA: TreeColours = { bark: '#86705a', leaf: '#7f9358', under: '#5c6f45' }
/** The leaning trunk and spreading branches of an umbrella-shaped thorn tree. */
export function addTrunk(batch: Batch, seed: number, height: number, bark: ColorRepresentation, at?: Matrix4): void {
  const n = noise(seed), up = new Vector3(0, 1, 0), limb = (from: Vector3, to: Vector3, r0: number, r1: number, sides: number) => {
    const line = to.clone().sub(from), length = line.length()
    const shape = new CylinderGeometry(r1, r0, length, sides, 1, true).translate(0, length / 2, 0)
    const p = shape.getAttribute('position'), v = new Vector3(), turn = line.normalize()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const axis = up.clone().cross(turn)
      if (axis.lengthSq() > 1e-6) v.applyAxisAngle(axis.normalize(), Math.acos(Math.min(1, turn.y)))
      p.setXYZ(i, v.x + from.x, v.y + from.y, v.z + from.z)
    }
    batch.add(shape, bark, { at, tone: (q) => 0.82 + 0.2 * Math.min(1, q.y / height) })
  }
  const fork = new Vector3(0.18 * n(1.5, 2.5) * height * 0.4, height * 0.42, 0.18 * n(3.5, 1.5) * height * 0.4)
  limb(new Vector3(0, -0.1, 0), fork, 0.2, 0.13, 7)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283 + n(i * 3.3, 8) * 0.5, out = height * (0.36 + 0.08 * n(i * 2.1, 4))
    limb(fork, new Vector3(fork.x + Math.cos(a) * out, height * (0.86 + 0.04 * n(i, 1)), fork.z + Math.sin(a) * out), 0.085, 0.03, 5)
  }
}
/** Flat, layered tops, darker below. Seven clumps make one crown; `simple` ones are for the distance. */
export function addCrown(batch: Batch, seed: number, height: number, { leaf, under }: TreeColours, at?: Matrix4, simple = false): void {
  const n = noise(seed + 9)
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * 6.283 + n(i * 5.1, 3) * 0.5, out = i === 6 ? 0 : height * 0.3, wide = height * (i === 6 ? 0.34 : 0.25 + 0.05 * n(i * 1.7, 6))
    const shape = new IcosahedronGeometry(1, simple ? 0 : 1), p = shape.getAttribute('position')
    for (let v = 0; v < p.count; v++) {
      const x = p.getX(v), y = p.getY(v), z = p.getZ(v), rough = 1 + 0.2 * n(x * 3.7 + i * 7, z * 3.7 + y * 2)
      p.setXYZ(v, x * wide * rough, (y > 0 ? y * 0.3 : y * 0.14) * wide * rough, z * wide * rough)
    }
    const place = within(at, { x: Math.cos(a) * out, y: height * (0.9 + (i === 6 ? 0.07 : 0.035 * n(i, 9))), z: Math.sin(a) * out })
    batch.add(shape, leaf, { at: place, tone: (_, q) => (q.y > 0 ? 0.84 + 0.22 * q.y : 0.62) * (1 + 0.05 * Math.sin(q.x * 19 + q.z * 11)) })
    if (i === 6) batch.add(new CylinderGeometry(height * 0.2, height * 0.12, 0.1, 6), under, { at: within(at, { y: height * 0.86 }) })
  }
}

export const ROOF = { width: 6.8, depth: 4.8, height: 2.75, rise: 0.55 }
/** A sheet stretched over four poles: it sags between them and has a short hanging edge. Its middle is at x = z = 0. */
export function roofSheet(batch: Batch, colours: [ColorRepresentation, ColorRepresentation], columns: number, at?: Matrix4): void {
  const { width: w, depth: d, height, rise } = ROOF, rows = 6
  const y = (x: number, z: number) => {
    const u = Math.abs(x) / (w / 2), v = Math.abs(z) / (d / 2)
    return height + rise * (1 - v) ** 1.25 - 0.13 * Math.sin(Math.min(1, u) * Math.PI) * (0.4 + v) - 0.1 * Math.cos(u * 1.4) * v
  }
  for (let c = 0; c < columns; c++) {
    const x0 = -w / 2 + (c / columns) * w, x1 = x0 + w / columns, stripe: number[] = []
    for (let r = 0; r < rows; r++) {
      const z0 = -d / 2 + (r / rows) * d, z1 = z0 + d / rows
      stripe.push(x0, y(x0, z0), z0, x0, y(x0, z1), z1, x1, y(x1, z1), z1, x0, y(x0, z0), z0, x1, y(x1, z1), z1, x1, y(x1, z0), z0)
    }
    for (const side of [-1, 1]) {
      const z = (side * d) / 2, a = [x0, y(x0, z), z], b = [x1, y(x1, z), z], low = (p: number[]) => [p[0]!, p[1]! - 0.3, z + side * 0.05]
      const tip = [(x0 + x1) / 2, a[1]! - 0.42, z + side * 0.06]
      if (side > 0) stripe.push(...a, ...low(a), ...b, ...b, ...low(a), ...low(b), ...low(a), ...tip, ...low(b))
      else stripe.push(...b, ...low(a), ...a, ...low(b), ...low(a), ...b, ...low(b), ...tip, ...low(a))
    }
    batch.add(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(stripe), 3)), colours[c % 2]!, { at })
  }
}
/** The four poles, with ropes to pegs in the ground. The pegs stay close to the poles, so nobody walks into them. */
export function addPoles(things: Batch, spots: Vec2[], middle: Vec2): void {
  for (const s of spots) {
    things.add(new CylinderGeometry(0.06, 0.07, ROOF.height + 0.12, 7).translate(0, ROOF.height / 2, 0), '#b89a72', { at: { ...s } })
    things.add(new CylinderGeometry(0.15, 0.17, 0.12, 8).translate(0, 0.06, 0), '#a08a6c', { at: { ...s } })
    things.add(new ConeGeometry(0.09, 0.14, 6), '#8d7350', { at: { x: s.x, y: ROOF.height + 0.2, z: s.z, turn: middle.x } })
  }
}

/** A white camp tent with a pointed roof, 4 x 4 m. Only for the distance: it has no door. */
export function campTent(batch: Batch, cloth: ColorRepresentation, roof: ColorRepresentation): void {
  batch.add(block(4, 2, 4), cloth, { skip: (n) => Math.abs(n.y) > 0.5, tone: (p) => 0.84 + 0.12 * Math.min(1, p.y / 2) })
  batch.add(new ConeGeometry(3.05, 1.5, 4, 1, true).rotateY(Math.PI / 4).translate(0, 2.75, 0), roof)
}

/** A sleeping mat with a pillow at its -x end and a folded blanket at the other. */
export function addMat(ground: Batch, things: Batch, at: Matrix4, { mat, edge, blanket }: { mat: ColorRepresentation; edge: ColorRepresentation; blanket: ColorRepresentation }): void {
  const lay = (w: number, d: number, x: number, y: number, colour: ColorRepresentation) => ground.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, 0), colour, { at })
  things.add(block(2, 0.06, 0.86), edge, { at })
  lay(1.9, 0.76, 0, 0.068, mat)
  for (const x of [-0.45, 0.05, 0.55]) lay(0.05, 0.76, x, 0.076, edge)
  things.add(new SphereGeometry(1, 10, 6).scale(0.18, 0.075, 0.3).translate(-0.78, 0.12, 0), '#eee7da', { at, smooth: true })
  things.add(block(0.4, 0.09, 0.72), blanket, { at: within(at, { x: 0.74, y: 0.06 }) })
  things.add(block(0.34, 0.06, 0.66), blanket, { at: within(at, { x: 0.74, y: 0.15 }), tone: () => 1.12 })
}

/** A soft travel bag about 0.55 m long. */
export function addBag(things: Batch, at: Matrix4, colour: ColorRepresentation): void {
  const roll = (length: number, r: number, c: ColorRepresentation) =>
    things.add(new CylinderGeometry(r, r, length, 10).rotateZ(Math.PI / 2).scale(1, 0.86, 1).translate(0, 0.155, 0), c, { at, tone: (p) => 0.78 + 0.9 * p.y })
  roll(0.5, 0.18, colour)
  roll(0.56, 0.145, colour)
  for (const x of [-0.12, 0.12]) things.add(new CylinderGeometry(0.187, 0.187, 0.035, 10).rotateZ(Math.PI / 2).scale(1, 0.86, 1).translate(x, 0.155, 0), '#cbb68f', { at })
  things.add(block(0.22, 0.03, 0.05), '#cbb68f', { at: within(at, { y: 0.35 }) })
}
