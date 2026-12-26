// Sizes and positions of Masjid al-Haram, in metres. Plain data: the map and the
// 3D models both read it, so what the pilgrim sees and what stops them always agree.
import type { Vec2 } from '../../types.ts'

const DEG = Math.PI / 180

export const KAABA = { halfX: 5.5, halfZ: 6.5, height: 13, baseHeight: 0.4, baseOut: 0.35 }
export const DOOR = { z: 3.5, width: 2, height: 3, bottom: 2.2 }
export const BLACK_STONE = { x: 5.5, y: 1.5, z: 6.5 }
export const YEMENI_CORNER = { x: -5.5, z: 6.5 }
export const HIJR = { z: -8.5, outer: 6, thick: 1.2, height: 1.3 }
export const MAQAM = { x: 17, z: -0.5, width: 1.2, height: 3 }
export const RING = { x: 0, z: -3.5, rx: 12, rz: 15 }
/** The pilgrim meets the start line here on the ideal path. */
export const START = { x: 7.2, z: 8.5 }
export const LINE_ANGLE = Math.atan2(-BLACK_STONE.z, BLACK_STONE.x)
export const ZAMZAM = [-10.4, -8.8, -7.2, -5.6].map((z) => ({ x: 34, z }))
export const FLOOR_RADIUS = 46
/** Gate and exit: `half` is half the width of the opening, `wall` the thickness beside it. */
export const GATE = { x: 4, front: 45, back: 58, half: 4, wall: 2, spring: 5, rise: 4.6, height: 17.5 }
export const EXIT = { z: 0, front: 45, back: 51.5, half: 3, wall: 2, spring: 4.2, rise: 3.6, height: 16 }

/** Angles follow angleAt in src/rites/circuits.ts: they grow anticlockwise from above, and z is negative ahead. */
export const at = (angle: number, radius: number): Vec2 => ({ x: Math.cos(angle) * radius, z: -Math.sin(angle) * radius })
/** Turn about y (Three.js rotation.y) that points an object's front, its +z side, at the centre. */
export const facingCentre = (angle: number): number => angle - Math.PI / 2

export type Bay = { angle: number; width: number }
const arc = (from: number, to: number, count: number): Bay[] => {
  const step = (to - from) / count
  return Array.from({ length: count }, (_, i) => ({
    angle: from + step * (i + 0.5), width: 2 * FLOOR_RADIUS * Math.sin(step / 2),
  }))
}
/** Arcade arches. Two arcs meet exactly at the start line, so its green light sits on a pier. */
export const BAYS: Bay[] = [
  ...arc(-78 * DEG, LINE_ANGLE, 3), ...arc(LINE_ANGLE, -6 * DEG, 5), ...arc(6 * DEG, 268 * DEG, 29),
]
export const bayDistance = (bay: Bay): number => Math.sqrt(FLOOR_RADIUS ** 2 - (bay.width / 2) ** 2)
