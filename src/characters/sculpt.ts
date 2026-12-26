// Builds a whole person as one mesh out of bent grids. Every corner follows one or two joints.
import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three'
import { J } from './body.ts'

export type Tint = 'skin' | 'main' | 'accent' | 'hair' | 'under' | 'shoe' | 'dark' | 'light' | 'lip' | 'prop' | 'cup'
export type Palette = Record<Tint, number>
/** Colours the crowd changes from person to person, by the number stored for them. 0 is a fixed colour. */
export const CROWD_TINTS: Tint[] = ['skin', 'main', 'accent', 'hair']

/**
 * `joint` and `other` are joint numbers; `share` is how far the corner follows `other`. `shade` darkens folds.
 * `hips` is how far it follows the pelvis as well, for cloth that hangs from the shoulders to the hips.
 */
export type Corner = { x: number; y: number; z: number; joint?: number; other?: number; share?: number; hips?: number; shade?: number }
type Grid = {
  tint: Tint
  across: number; down: number          // number of steps each way
  closed?: boolean                      // the first and last columns meet
  joint?: number                        // for corners that do not name their own
  at(u: number, v: number): Corner      // u and v run from 0 to 1
}

export class Sculpt {
  private spots: number[] = []
  private normals: number[] = []
  private tints: Tint[] = []
  private shades: number[] = []
  private joints: number[] = []
  private shares: number[] = []
  private index: number[] = []

  /** Seen from outside, u should run anticlockwise (to the viewer's right) while v runs down. */
  grid({ tint, across, down, closed = false, joint = 0, at }: Grid): void {
    const start = this.spots.length / 3, columns = closed ? across : across + 1
    for (let j = 0; j <= down; j++) for (let i = 0; i < columns; i++) {
      const c = at(i / across, j / down)
      this.spots.push(c.x, c.y, c.z)
      this.tints.push(tint)
      this.shades.push(c.shade ?? 1)
      const share = c.other === undefined ? 0 : (c.share ?? 0), hips = c.hips ?? 0
      this.joints.push(c.joint ?? joint, c.other ?? 0, J.pelvis, 0)
      this.shares.push(1 - share - hips, share, hips, 0)
    }
    const from = this.index.length
    for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
      const a = start + j * columns + i, b = start + j * columns + ((i + 1) % columns)
      const c = a + columns, d = b + columns
      this.index.push(a, c, b, b, c, d)
    }
    this.smooth(start, from)
  }

  /** Shares normals between corners in the same place, so poles and seams do not show. */
  private smooth(start: number, from: number): void {
    const sums = new Map<string, Vector3>()
    const key = (i: number): string => [0, 1, 2].map((k) => Math.round(this.spots[i * 3 + k]! * 1e4)).join()
    const p = (i: number): Vector3 => new Vector3(this.spots[i * 3], this.spots[i * 3 + 1], this.spots[i * 3 + 2])
    for (let t = from; t < this.index.length; t += 3) {
      const [a, b, c] = [this.index[t]!, this.index[t + 1]!, this.index[t + 2]!]
      const normal = p(b).sub(p(a)).cross(p(c).sub(p(a)))
      for (const i of [a, b, c]) sums.set(key(i), (sums.get(key(i)) ?? new Vector3()).add(normal))
    }
    for (let i = start; i < this.spots.length / 3; i++) {
      const n = (sums.get(key(i)) ?? new Vector3(0, 1, 0)).normalize()
      this.normals.push(n.x, n.y, n.z)
    }
  }

  /** An egg shape around a point, turned so that its z axis looks along `facing`. */
  blob(tint: Tint, centre: Vector3, size: [number, number, number], joint: number, options: { facing?: Vector3; sides?: number; shade?: number } = {}): void {
    const { facing = new Vector3(0, 0, 1), sides = 8, shade } = options
    const f = facing.clone().normalize()
    const r = new Vector3(0, 1, 0).cross(f).normalize(), up = f.clone().cross(r)
    this.grid({
      tint, across: sides, down: Math.max(3, Math.round(sides * 0.6)), closed: true, joint,
      at: (u, v) => {
        const a = u * Math.PI * 2, b = v * Math.PI
        const p = centre.clone()
          .addScaledVector(r, Math.sin(b) * Math.sin(a) * size[0])
          .addScaledVector(up, Math.cos(b) * size[1])
          .addScaledVector(f, Math.sin(b) * Math.cos(a) * size[2])
        return { x: p.x, y: p.y, z: p.z, shade }
      },
    })
  }

  /** A round cord through a few points. `radius` may change along it. */
  cord(tint: Tint, points: Vector3[], radius: (v: number) => number, joint: number | ((v: number) => Partial<Corner>), sides = 5, steps = points.length - 1, shade = 1): void {
    const at = (v: number): Vector3 => {
      const s = Math.min(points.length - 1.0001, v * (points.length - 1)), i = Math.floor(s)
      return points[i]!.clone().lerp(points[i + 1]!, s - i)
    }
    const middle = at(0.5).sub(at(0))
    const guide = Math.abs(middle.clone().normalize().z) > 0.8 ? new Vector3(0, 1, 0) : new Vector3(0, 0, 1)
    // One ring at each end closes the cord to a point.
    const down = steps + 2
    this.grid({
      tint, across: sides, down, closed: true, joint: typeof joint === 'number' ? joint : 0,
      at: (u, w) => {
        const row = Math.round(w * down)
        const v = Math.min(1, Math.max(0, (row - 1) / steps))
        const along = at(Math.min(1, v + 0.02)).sub(at(Math.max(0, v - 0.02))).normalize()
        const side = guide.clone().cross(along).normalize(), front = along.clone().cross(side)
        const a = u * Math.PI * 2, r = row === 0 || row === down ? 0 : radius(v)
        const p = at(v).addScaledVector(side, -Math.sin(a) * r).addScaledVector(front, Math.cos(a) * r)
        return { x: p.x, y: p.y, z: p.z, shade, ...(typeof joint === 'function' ? joint(v) : {}) }
      },
    })
  }

  get triangles(): number { return this.index.length / 3 }

  /** Colours are baked in, except in a crowd, where the shader adds each person's own. */
  build(palette: Palette, forCrowd = false): BufferGeometry {
    const count = this.tints.length
    const colors = new Float32Array(count * 3), slots = new Float32Array(count)
    const c = new Color()
    this.tints.forEach((tint, i) => {
      const slot = forCrowd ? CROWD_TINTS.indexOf(tint) + 1 : 0
      c.set(slot ? 0xffffff : palette[tint]).multiplyScalar(this.shades[i]!)
      c.toArray(colors, i * 3)
      slots[i] = slot
    })
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.spots), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3))
    g.setAttribute('color', new BufferAttribute(colors, 3))
    g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(this.joints), 4))
    g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(this.shares), 4))
    if (forCrowd) g.setAttribute('slot', new BufferAttribute(slots, 1))
    g.setIndex(this.index)
    return g
  }
}
