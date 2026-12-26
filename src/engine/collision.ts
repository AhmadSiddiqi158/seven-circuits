import type { Collider, PlaceMap, Vec2 } from '../types.ts'
import { clamp } from './maths.ts'

type Bounds = PlaceMap['bounds']
type Box = Extract<Collider, { shape: 'box' }>
type Push = { x: number; z: number; depth: number }

const PASSES = 40 // sharp corners need many; open ground stops after one
const TOUCH = 1e-6

// A box's angle turns it the same way as Three.js rotation.y, so a model and its collider can share it.
function toLocal(box: Box, x: number, z: number): Vec2 {
  const c = Math.cos(box.angle), s = Math.sin(box.angle)
  return { x: x * c - z * s, z: x * s + z * c }
}
function toWorld(box: Box, x: number, z: number): Vec2 {
  const c = Math.cos(box.angle), s = Math.sin(box.angle)
  return { x: x * c + z * s, z: -x * s + z * c }
}

/** Unit direction and distance that take the circle out of a collider, or null when they do not touch. */
function pushOut(pos: Vec2, radius: number, c: Collider): Push | null {
  if (c.shape === 'circle') {
    const dx = pos.x - c.x, dz = pos.z - c.z
    const far = Math.hypot(dx, dz)
    const depth = c.r + radius - far
    if (depth <= TOUCH) return null
    return far > TOUCH ? { x: dx / far, z: dz / far, depth } : { x: 1, z: 0, depth }
  }
  const p = toLocal(c, pos.x - c.x, pos.z - c.z)
  const nearX = clamp(p.x, -c.halfX, c.halfX), nearZ = clamp(p.z, -c.halfZ, c.halfZ)
  const dx = p.x - nearX, dz = p.z - nearZ
  const far = Math.hypot(dx, dz)
  let local: Push
  if (far > TOUCH) {
    if (radius - far <= TOUCH) return null
    local = { x: dx / far, z: dz / far, depth: radius - far }
  } else {
    // The centre is inside the box, so leave by the nearest side.
    const outX = c.halfX - Math.abs(p.x), outZ = c.halfZ - Math.abs(p.z)
    local = outX < outZ
      ? { x: p.x < 0 ? -1 : 1, z: 0, depth: outX + radius }
      : { x: 0, z: p.z < 0 ? -1 : 1, depth: outZ + radius }
  }
  return { ...toWorld(c, local.x, local.z), depth: local.depth }
}

const keepInside = (pos: Vec2, r: number, b: Bounds): Vec2 => ({
  x: clamp(pos.x, b.minX + r, b.maxX - r),
  z: clamp(pos.z, b.minZ + r, b.maxZ - r),
})

/** Moves a circle out of everything it overlaps. Only the overlapping part is removed, so it slides along walls. */
export function resolve(pos: Vec2, radius: number, colliders: readonly Collider[], bounds: Bounds): Vec2 {
  let at = keepInside(pos, radius, bounds)
  for (let pass = 0; pass < PASSES; pass++) {
    // Deepest first: the order of the list then never matters, which is what keeps corners still.
    let worst: Push | null = null
    for (const c of colliders) {
      const push = pushOut(at, radius, c)
      if (push && push.depth > (worst?.depth ?? 0)) worst = push
    }
    if (!worst) break
    at = keepInside({ x: at.x + worst.x * worst.depth, z: at.z + worst.z * worst.depth }, radius, bounds)
  }
  return at
}

/** True when the circle still overlaps something by more than `slack` metres. */
export const overlaps = (pos: Vec2, radius: number, colliders: readonly Collider[], slack = 0.005): boolean =>
  colliders.some((c) => (pushOut(pos, radius, c)?.depth ?? 0) > slack)

/** How far along from→to the first collider is met: 0 at `from`, 1 when the way is clear. */
export function castSegment(from: Vec2, to: Vec2, colliders: readonly Collider[], padding = 0): number {
  let first = 1
  for (const c of colliders) first = Math.min(first, c.shape === 'circle' ? hitCircle(from, to, c, padding) : hitBox(from, to, c, padding))
  return first
}

function hitCircle(from: Vec2, to: Vec2, c: Extract<Collider, { shape: 'circle' }>, padding: number): number {
  const dx = to.x - from.x, dz = to.z - from.z
  const ox = from.x - c.x, oz = from.z - c.z
  const r = c.r + padding
  const gap = ox * ox + oz * oz - r * r
  if (gap <= 0) return 0
  const a = dx * dx + dz * dz, b = ox * dx + oz * dz
  const root = b * b - a * gap
  if (a === 0 || b >= 0 || root < 0) return 1
  return Math.min(1, (-b - Math.sqrt(root)) / a)
}

function hitBox(from: Vec2, to: Vec2, c: Box, padding: number): number {
  const a = toLocal(c, from.x - c.x, from.z - c.z), b = toLocal(c, to.x - c.x, to.z - c.z)
  let enter = 0, leave = 1
  for (const [start, end, half] of [[a.x, b.x, c.halfX + padding], [a.z, b.z, c.halfZ + padding]] as const) {
    const d = end - start
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(start) >= half) return 1
      continue
    }
    const t1 = (-half - start) / d, t2 = (half - start) / d
    enter = Math.max(enter, Math.min(t1, t2))
    leave = Math.min(leave, Math.max(t1, t2))
  }
  return enter < leave ? enter : 1
}
