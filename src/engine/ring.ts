import type { PlaceMap, Vec2 } from '../types.ts'
import { headingOf, wrapAngle } from './maths.ts'

/** The ellipse walked in tawaf. Everything here runs anticlockwise, as seen from above. */
export type Ring = NonNullable<PlaceMap['circuit']>['ring']

/** Angle along the ellipse. It grows anticlockwise, like angleAt in the counting rules. */
export const ringAngle = (pos: Vec2, ring: Ring): number => Math.atan2(-(pos.z - ring.z) / ring.rz, (pos.x - ring.x) / ring.rx)

/** How far out a position is: 1 on the ideal path, 2 on an ellipse twice the size. */
export const ringScale = (pos: Vec2, ring: Ring): number => Math.hypot((pos.x - ring.x) / ring.rx, (pos.z - ring.z) / ring.rz)

export const ringPoint = (angle: number, ring: Ring, scale = 1): Vec2 => ({
  x: ring.x + Math.cos(angle) * ring.rx * scale,
  z: ring.z - Math.sin(angle) * ring.rz * scale,
})

/** Metres walked for each radian of ringAngle. */
export const ringPace = (angle: number, ring: Ring, scale = 1): number =>
  Math.hypot(Math.sin(angle) * ring.rx, Math.cos(angle) * ring.rz) * scale

/**
 * Heading that carries on around the ring from here, at the same distance from the centre.
 * It aims at the end of the coming step, because following the exact tangent would drift outwards.
 */
export function ringForward(pos: Vec2, ring: Ring, speed = 3.4): number {
  const angle = ringAngle(pos, ring), scale = ringScale(pos, ring)
  if (scale < 1e-6) return 0
  const next = ringPoint(angle + speed / 60 / ringPace(angle, ring, scale), ring, scale)
  return headingOf(next.x - pos.x, next.z - pos.z)
}

/**
 * Metres from one position to another around the ring, by the shorter way, measured at the second one's
 * distance from the centre. Negative means clockwise.
 */
export function ringGap(from: Vec2, to: Vec2, ring: Ring): number {
  const start = ringAngle(from, ring), turn = wrapAngle(ringAngle(to, ring) - start)
  return turn * ringPace(start + turn / 2, ring, ringScale(to, ring))
}
