import type { Vec2 } from '../types.ts'

// A heading of 0 faces +z, and grows the way Three.js rotation.y does: forward is (sin h, cos h).
export const headingOf = (dx: number, dz: number): number => Math.atan2(dx, dz)
export const forward = (heading: number): Vec2 => ({ x: Math.sin(heading), z: Math.cos(heading) })

export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
export const smoothstep = (v: number, from: number, to: number): number => {
  const t = clamp((v - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}
export const wrapAngle = (a: number): number => {
  const full = Math.PI * 2
  return ((((a + Math.PI) % full) + full) % full) - Math.PI
}
export const lerpAngle = (a: number, b: number, t: number): number => a + wrapAngle(b - a) * t

/** Share of the gap to close this step, so that smoothing does not depend on the frame rate. */
export const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt)

/** Small repeatable random numbers from 0 to 1 (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
