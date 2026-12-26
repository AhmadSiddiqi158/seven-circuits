import { Vector3 } from 'three'
import { lerp } from '../engine/maths.ts'
import { J, type Body } from './body.ts'
import type { Rig } from './rig.ts'
import type { Sculpt } from './sculpt.ts'

/** How much higher than on the ground the hips are in the chair. */
export const SEAT = 0.07

/** Drawn where the seated person is, so its corners are turned back out of the seated pose by using the hips' joint. */
export function wheelchair(s: Sculpt, b: Body, rig: Rig, hip: { height: number; ahead: number }): void {
  const g = b.girth
  // The pelvis is not tipped, so its joint only moves things; undo that to work in real positions.
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y - hip.height + rig.bind.pelvis.y, z - hip.ahead)
  const seat = hip.height - 0.1 * g, z = hip.ahead
  const tube = (points: Vector3[], r: number, sides = 4): void => s.cord('prop', points, () => r, J.pelvis, sides, points.length - 1)
  for (const side of [1, -1]) {
    const x = side * 0.27 * g
    const ring = (radius: number, y: number, middle: number, r: number, steps: number): void =>
      tube(Array.from({ length: steps + 1 }, (_, i) => at(x, y + Math.cos((i / steps) * Math.PI * 2) * radius, middle + Math.sin((i / steps) * Math.PI * 2) * radius)), r)
    ring(0.28, 0.295, z - 0.06, 0.018, 14)
    ring(0.075, 0.09, z + 0.38, 0.018, 7)
    tube([at(x, 0.295, z - 0.33), at(x, 0.295, z + 0.22)], 0.008)
    tube([at(x, 0.02, z - 0.06), at(x, 0.57, z - 0.06)], 0.008)
    tube([at(x * 0.94, 0.95, z - 0.36), at(x * 0.94, 0.93, z - 0.23), at(x * 0.94, seat, z - 0.19), at(x * 0.94, seat, z + 0.3), at(x * 0.9, 0.09, z + 0.42)], 0.014)
    tube([at(x, 0.66, z - 0.2), at(x, 0.66, z + 0.18)], 0.02)
  }
  const slab = (corners: [number, number][], half: number): void => s.grid({
    tint: 'prop', across: 4, down: 1, joint: J.pelvis,
    at: (u, v) => {
      const [y, front] = corners[Math.round(u * 4) % 4]!
      const p = at(lerp(-half, half, v), y, front)
      return { x: p.x, y: p.y, z: p.z }
    },
  })
  slab([[seat, z - 0.2], [seat, z + 0.3], [seat - 0.03, z + 0.3], [seat - 0.03, z - 0.2]], 0.25 * g)
  slab([[seat, z - 0.19], [0.88, z - 0.23], [0.88, z - 0.26], [seat, z - 0.22]], 0.25 * g)
}
