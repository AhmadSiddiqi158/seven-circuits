// Building shapes used by more than one place: pointed arches, columns, soft shading on the ground.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Path, Shape, SphereGeometry,
  Vector2, type ColorRepresentation, type Matrix4,
} from 'three'
import type { Vec2 } from '../../types.ts'
import { Batch, placed, type Placement } from './kit.ts'

/** A pointed opening: straight sides up to `spring`, then two arcs that meet `rise` higher. */
export type Opening = { x?: number; half: number; bottom?: number; spring: number; rise: number }

/** Points over the arch from its left spring to its right one. x and y only, y up. `grow` moves it outwards. */
export function archCurve({ x = 0, half, spring, rise }: Opening, segments: number, grow = 0): Vector2[] {
  const centre = (rise * rise - half * half) / (2 * half)     // each arc is centred across the middle
  const radius = half + centre + grow
  const top = Math.acos(centre / radius)                       // where the two arcs meet
  const left = Array.from({ length: segments + 1 }, (_, i) => {
    const a = (top * i) / segments
    return new Vector2(x + centre - radius * Math.cos(a), spring + radius * Math.sin(a))
  })
  const right = left.slice(0, -1).reverse().map((p) => new Vector2(2 * x - p.x, p.y))
  return [...left, ...right]
}

const outline = (o: Opening, segments: number): Vector2[] => {
  const x = o.x ?? 0, bottom = o.bottom ?? 0
  return [new Vector2(x - o.half, bottom), ...archCurve(o, segments), new Vector2(x + o.half, bottom)]
}

/** A wall standing on y = `bottom` with arched openings. Its front is at z = 0 and it goes back by `depth`. */
export function archWall(width: number, bottom: number, top: number, depth: number, openings: Opening[], segments: number): BufferGeometry {
  const w = width / 2
  const doors = openings.filter((o) => (o.bottom ?? 0) <= bottom)
  const shape = new Shape([new Vector2(-w, top), new Vector2(-w, bottom)])
  for (const o of doors) for (const p of outline({ ...o, bottom }, segments)) shape.lineTo(p.x, p.y)
  shape.lineTo(w, bottom)
  shape.lineTo(w, top)
  shape.closePath()
  for (const o of openings) if (!doors.includes(o)) shape.holes.push(new Path(outline(o, segments)))
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth)
}

/** A flat arched panel facing +z, for doors, niches and lit windows. */
export function archPanel(o: Opening, segments: number): BufferGeometry {
  const points = outline(o, segments)
  const middle = new Vector2(o.x ?? 0, o.spring)
  const position: number[] = []
  points.forEach((p, i) => {
    const next = points[(i + 1) % points.length]!
    position.push(middle.x, middle.y, 0, next.x, next.y, 0, p.x, p.y, 0)
  })
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
}

/** Arch stones in alternating colours, standing `out` in front of z = 0. `under` draws their lower side too. */
export function addVoussoirs(batch: Batch, o: Opening, segments: number, band: number, out: number,
  colours: [ColorRepresentation, ColorRepresentation], at?: Matrix4, under = true): void {
  const inner = archCurve(o, segments), outer = archCurve(o, segments, band)
  // The outer curve is a little longer; both have the same number of points, so each stone is a wedge.
  for (let i = 0; i + 1 < inner.length; i++) {
    const a = inner[i]!, b = inner[i + 1]!, c = outer[i + 1]!, d = outer[i]!
    const face = [a.x, a.y, out, b.x, b.y, out, c.x, c.y, out, a.x, a.y, out, c.x, c.y, out, d.x, d.y, out]
    const rim = [d.x, d.y, out, c.x, c.y, out, c.x, c.y, 0, d.x, d.y, out, c.x, c.y, 0, d.x, d.y, 0]
    const below = [b.x, b.y, out, a.x, a.y, out, a.x, a.y, 0, b.x, b.y, out, a.x, a.y, 0, b.x, b.y, 0]
    const stone = new BufferGeometry()
    stone.setAttribute('position', new BufferAttribute(new Float32Array([...face, ...rim, ...(under ? below : [])]), 3))
    batch.add(stone, colours[i % 2]!, { at })
  }
}

export const block = (width: number, height: number, depth: number): BufferGeometry =>
  new BoxGeometry(width, height, depth).translate(0, height / 2, 0)

/** Combines a parent transform with a local one. */
export const within = (parent: Matrix4 | undefined, local: Placement): Matrix4 =>
  parent ? parent.clone().multiply(placed(local)) : placed(local)

export function addColumn(batch: Batch, spot: { x: number; z: number }, height: number, radius: number,
  colours: { shaft: ColorRepresentation; trim: ColorRepresentation }, sides: number, at?: Matrix4): void {
  const foot = radius * 0.9, cap = radius * 1.6
  const put = (y: number, turn = 0) => ({ at: within(at, { ...spot, y, turn }) })
  batch.add(block(radius * 2.9, foot, radius * 2.9), colours.trim, put(0))
  batch.add(new CylinderGeometry(radius * 0.86, radius, height - foot - cap, sides, 1, true).translate(0, (height - foot - cap) / 2, 0),
    colours.shaft, { ...put(foot), smooth: true })
  batch.add(new CylinderGeometry(radius * 1.75, radius * 0.9, cap, 4, 1).rotateY(Math.PI / 4).translate(0, cap / 2, 0),
    colours.trim, put(height - cap))
}

/** Half a ball on a low drum, with a small plain finial. */
export function addDome(batch: Batch, radius: number, colours: { drum: ColorRepresentation; dome: ColorRepresentation; tip: ColorRepresentation },
  sides: number, at?: Matrix4): void {
  const drum = radius * 0.22
  batch.add(new CylinderGeometry(radius * 1.02, radius * 1.06, drum, sides, 1, true).translate(0, drum / 2, 0), colours.drum, { at })
  batch.add(new SphereGeometry(radius, sides, Math.max(3, sides >> 2), 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.92, 1).translate(0, drum, 0),
    colours.dome, { at, smooth: true })
  batch.add(new ConeGeometry(radius * 0.06, radius * 0.42, 5).translate(0, drum + radius * 1.1, 0), colours.tip, { at })
}

/** Small blocks along the top of a wall, centred on x = 0, facing z. They have no back. */
export function addMerlons(batch: Batch, width: number, count: number, height: number, depth: number, colour: ColorRepresentation, at?: Matrix4): void {
  const step = width / count
  for (let i = 0; i < count; i++) {
    const shape = new CylinderGeometry(step * 0.2, step * 0.36, height, 4, 1).rotateY(Math.PI / 4).scale(1, 1, depth / (step * 0.5))
    batch.add(shape.translate((i + 0.5) * step - width / 2, height / 2, 0), colour, { at, skip: (n) => n.z < -0.6 || n.y < -0.6 })
  }
}

/** Points of a rectangle with rounded corners, in the same order and number for any size. A circle when both halves are 0. */
export function roundedOutline(halfX: number, halfZ: number, radius: number, perCorner = 5, centre: Vec2 = { x: 0, z: 0 }): Vec2[] {
  const points: Vec2[] = []
  for (const [sx, sz, from] of [[1, -1, 0], [-1, -1, 1], [-1, 1, 2], [1, 1, 3]] as const) {
    for (let i = 0; i <= perCorner; i++) {
      const a = ((from + i / perCorner) * Math.PI) / 2
      points.push({ x: centre.x + sx * halfX + radius * Math.cos(a), z: centre.z + sz * halfZ - radius * Math.sin(a) })
    }
  }
  return points
}

/** Soft edges lying on the ground. They fade from the first outline to the second, without a texture. */
export class SoftGround {
  private readonly position: number[] = []
  private readonly colour: number[] = []

  fade(from: Vec2[], to: Vec2[], strength: number, tint: [number, number, number] = [0, 0, 0], closed = true): this {
    const levels = [[0, 1], [0.22, 0.62], [0.5, 0.26], [0.78, 0.07], [1, 0]] as const
    const point = (i: number, t: number, a: number) => {
      const p = from[i % from.length]!, q = to[i % to.length]!
      this.position.push(p.x + (q.x - p.x) * t, 0, p.z + (q.z - p.z) * t)
      this.colour.push(...tint, a * strength)
    }
    for (let i = 0; i < from.length - (closed ? 0 : 1); i++) {
      for (let l = 0; l + 1 < levels.length; l++) {
        const [t0, a0] = levels[l]!, [t1, a1] = levels[l + 1]!
        point(i, t0, a0); point(i, t1, a1); point(i + 1, t1, a1)
        point(i, t0, a0); point(i + 1, t1, a1); point(i + 1, t0, a0)
      }
    }
    return this
  }

  build(): BufferGeometry {
    const shape = new BufferGeometry()
    shape.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3))
    shape.setAttribute('color', new BufferAttribute(new Float32Array(this.colour), 4))
    return shape
  }
}
