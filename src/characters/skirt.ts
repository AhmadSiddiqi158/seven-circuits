// Cloth around both legs. It is wrapped around the thighs and shins again on every frame, so it opens with each
// step and folds properly when the pilgrim bows, kneels and sits.
import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three'
import { clamp, lerp, smoothstep } from '../engine/maths.ts'
import type { Garment } from './figure.ts'
import { clothAt } from './figure.ts'
import type { Rig } from './rig.ts'
import type { Body } from './body.ts'

type Cut = {
  top: number                                   // where it starts, up the trunk (0 hips, 1 neck)
  length: number                                // metres below the hip joint, along the leg
  off: number                                   // looseness at the hips
  width: [hip: number, knee: number, hem: number]  // radius around each leg
  folds: number
  wrap?: boolean                                // the visible edge of a wrapped cloth
}
export function cutFor(garment: Garment, b: Body): Cut {
  const g = b.girth, leg = b.thigh + b.shin
  switch (garment) {
    case 'dress': return { top: 0.48, length: leg + b.ankle * 0.45, off: 0.0155, width: [0.105, 0.125, 0.15], folds: 0.011 }
    case 'coat': return { top: 0.48, length: leg + b.ankle * 0.1, off: 0.0155, width: [0.108, 0.128, 0.148], folds: 0.009 }
    case 'longShirt': return { top: 0.48, length: b.thigh + b.shin * 0.22, off: 0.0155, width: [0.092, 0.102, 0.112], folds: 0.007 }
    case 'top': return { top: 0.48, length: 0.1 * g, off: 0.0155, width: [0.082, 0.085, 0.085], folds: 0.004 }
    case 'ihram': case 'ihramShoulder': return { top: 0.36, length: b.thigh + b.shin * 0.7, off: 0.018, width: [0.09, 0.1, 0.108], folds: 0.008, wrap: true }
  }
}

export class Skirt {
  readonly geometry = new BufferGeometry()
  private readonly rows: number
  private readonly columns: number
  private readonly spots: Float32Array
  private readonly normals: Float32Array
  private readonly cut: Cut
  private readonly rig: Rig
  private readonly garment: Garment

  constructor(rig: Rig, garment: Garment, color: number, detail: number) {
    this.rig = rig
    this.garment = garment
    this.cut = cutFor(garment, rig.body)
    this.columns = Math.max(10, Math.round(40 * detail))
    this.rows = Math.max(4, Math.round(lerp(5, 16, clamp(this.cut.length / 0.7, 0, 1)) * detail))
    const count = this.columns * (this.rows + 2) // one more row turns the hem in, so the cloth looks thick
    this.spots = new Float32Array(count * 3)
    this.normals = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3), c = new Color()
    const index: number[] = []
    for (let j = 0; j <= this.rows + 1; j++) for (let i = 0; i < this.columns; i++) {
      const v = Math.min(1, j / this.rows), hem = j > this.rows
      c.set(color).multiplyScalar((hem ? 0.62 : 1) * (1 + this.fold(i, v) * 14) * (this.cut.wrap && i === this.edge - 1 ? 0.62 : 1))
      c.toArray(colors, (j * this.columns + i) * 3)
      if (j > this.rows) continue
      const a = j * this.columns + i, b = j * this.columns + ((i + 1) % this.columns)
      index.push(a, a + this.columns, b, b, a + this.columns, b + this.columns)
    }
    this.geometry.setAttribute('position', new BufferAttribute(this.spots, 3))
    this.geometry.setAttribute('normal', new BufferAttribute(this.normals, 3))
    this.geometry.setAttribute('color', new BufferAttribute(colors, 3))
    this.geometry.setIndex(index)
  }

  /** Column where the outer end of a wrapped cloth lies: at the front, a little to the left. */
  private get edge(): number { return Math.round(this.columns * 0.07) }

  private fold(column: number, v: number): number {
    const a = (column / this.columns) * Math.PI * 2
    const { folds, wrap } = this.cut
    const wave = Math.sin(a * 8 + 0.8) * 0.65 + Math.sin(a * 5 - 1.1) * 0.35
    const step = wrap ? 1.5 * smoothstep(this.edge - column, 8, 0) * (column < this.edge ? 1 : 0) : 0
    return (wave * smoothstep(v, 0.25, 0.9) - step) * folds
  }

  /** `sway` moves the back of the hem, in metres: it trails behind while walking. */
  update(sway = 0): void {
    const { rig, cut, garment, rows, columns, spots } = this
    const b = rig.body, g = b.girth
    const { at, turn } = rig
    const pelvisDown = new Vector3(0, -1, 0).applyQuaternion(turn.pelvis)
    const right = new Vector3(1, 0, 0).applyQuaternion(turn.pelvis)
    const start = -cut.top * b.trunk
    const chestPoint = new Vector3()

    for (let j = 0; j <= rows; j++) {
      const v = j / rows, down = lerp(start, cut.length, v)
      // The part around the hips is stiff and follows the pelvis.
      const pelvis = at.pelvis.clone().addScaledVector(pelvisDown, down)
      const front = pelvisDown.clone().cross(right)
      const up = clamp(-down / b.trunk, -0.1, 0.5)

      // The top goes under the shirt or the upper cloth.
      const tuck = cut.wrap ? 0.013 * smoothstep(-down / b.trunk, -0.18, 0.02) : 0.008 * smoothstep(up, 0.27, 0.4)

      const along = Math.max(0, down)
      const l = onLeg(rig, 'L', along), r = onLeg(rig, 'R', along)
      const way = l.way.clone().add(r.way).normalize()
      const x = right.clone().addScaledVector(way, -right.dot(way)).normalize(), z = way.clone().cross(x)
      const middle = l.at.clone().add(r.at).multiplyScalar(0.5), apart = l.at.clone().sub(r.at).multiplyScalar(0.5)
      const w = cut.width, kneeAt = b.thigh
      const radius = (down < kneeAt ? lerp(w[0], w[1], clamp(down / kneeAt, 0, 1)) : lerp(w[1], w[2], clamp((down - kneeAt) / b.shin, 0, 1))) * g
      const share = smoothstep(down, -0.04, 0.2 * (b.hip / 0.86))
      const trail = v * v

      for (let i = 0; i < columns; i++) {
        const a = (i / columns) * Math.PI * 2, sin = Math.sin(a), cos = Math.cos(a)
        const fold = this.fold(i, v)
        const c = clothAt(b, garment, a, Math.max(up, 0.02), cut.off - tuck + fold)
        const p = pelvis.clone().addScaledVector(right, c.x).addScaledVector(front, c.z)
        // Above the hips it bends with the back, exactly like the shirt that covers it.
        const back = c.share ?? 0
        if (up > 0.05 && back > 0) p.lerp(chestPoint.set(c.x, c.y, c.z).sub(rig.bind.chest).applyQuaternion(turn.chest).add(at.chest), back)
        if (share > 0) {
          const d = x.clone().multiplyScalar(sin).addScaledVector(z, cos)
          // The cloth touches whichever leg is further out in this direction, and spans the gap between them.
          const lean = clamp(apart.dot(d) / (0.05 * g), -1, 1)
          p.lerp(middle.clone().addScaledVector(apart, lean).addScaledVector(d, radius + fold), share)
        }
        // Only the back trails: the front rests against the leading leg.
        p.z += sway * trail * (0.55 - 0.45 * cos)
        p.y = Math.max(p.y, 0.014)
        p.toArray(spots, (j * columns + i) * 3)
        if (j === rows) p.lerp(middle, 0.12).toArray(spots, ((rows + 1) * columns + i) * 3)
      }
    }
    this.light()
    this.geometry.getAttribute('position').needsUpdate = true
    this.geometry.getAttribute('normal').needsUpdate = true
  }

  private light(): void {
    const { rows, columns, spots, normals } = this
    const p = (j: number, i: number, k: number): number => spots[(j * columns + ((i + columns) % columns)) * 3 + k]!
    for (let j = 0; j <= rows + 1; j++) for (let i = 0; i < columns; i++) {
      const above = Math.max(0, Math.min(rows, j) - 1), below = Math.min(rows, j + 1), row = Math.min(rows, j)
      const ax = p(row, i + 1, 0) - p(row, i - 1, 0), ay = p(row, i + 1, 1) - p(row, i - 1, 1), az = p(row, i + 1, 2) - p(row, i - 1, 2)
      const dx = p(below, i, 0) - p(above, i, 0), dy = p(below, i, 1) - p(above, i, 1), dz = p(below, i, 2) - p(above, i, 2)
      const nx = dy * az - dz * ay, ny = dz * ax - dx * az, nz = dx * ay - dy * ax
      const size = Math.hypot(nx, ny, nz) || 1, at = (j * columns + i) * 3
      normals[at] = nx / size
      normals[at + 1] = ny / size
      normals[at + 2] = nz / size
    }
  }
}

/** A point along the leg and the direction there, with the knee rounded off. */
function onLeg(rig: Rig, side: 'L' | 'R', along: number): { at: Vector3; way: Vector3 } {
  const { thigh, girth } = rig.body
  const hip = rig.at[`thigh${side}`], knee = rig.at[`shin${side}`], ankle = rig.at[`foot${side}`]
  const upper = knee.clone().sub(hip).normalize(), lower = ankle.clone().sub(knee).normalize()
  const soft = 0.065 * girth, t = clamp((along - thigh + soft) / (2 * soft), 0, 1)
  const at = along < thigh - soft ? hip.clone().addScaledVector(upper, along)
    : along > thigh + soft ? knee.clone().addScaledVector(lower, along - thigh)
      : knee.clone().addScaledVector(upper, -soft * (1 - t) ** 2).addScaledVector(lower, soft * t ** 2)
  return { at, way: upper.lerp(lower, t).normalize() }
}
