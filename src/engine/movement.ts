import type { Collider, InputFrame, PlaceMap, Vec2 } from '../types.ts'
import { overlaps, resolve } from './collision.ts'
import { clamp, forward, headingOf, wrapAngle } from './maths.ts'
import { ringForward, ringGap, ringScale, type Ring } from './ring.ts'

// Metres per second. Brisker than life, because walking times are shortened.
export const SPEED = { walk: 3.4, brisk: 4.2, hurry: 4.6, timePassing: 6.8 } as const
export const PILGRIM_RADIUS = 0.4
const SPEED_UP = 0.15               // seconds from standing to full speed
const SLOW_DOWN = 0.1
const TURN = Math.PI * 3            // 540 degrees a second
const ARRIVED = 0.05
const GIVE_UP = 1                   // seconds without getting closer
const HOLD = 0.01                   // share of full speed: less headway than this in a corner is only trembling
const NEAR = 2.5                    // metres: closer than this, a tap walks straight even on the ring

/**
 * Stick or key input as a direction on the ground, with "up" along `heading`: the camera's direction, or
 * ringForward() in tawaf, where left is then towards the Kaaba. Longer than 1 is trimmed, so diagonals are not faster.
 */
export function steer(move: { x: number; y: number }, heading: number): Vec2 {
  const size = Math.max(1, Math.hypot(move.x, move.y))
  const x = move.x / size, y = move.y / size
  const f = forward(heading)
  return { x: f.x * y - f.z * x, z: f.z * y + f.x * x }
}

export type World = {
  colliders: readonly Collider[]; bounds: PlaceMap['bounds']
  /** Set in tawaf, so that tap-to-walk goes round the ring and never through the middle. */
  ring?: Ring
}
/** `behind`: in tawaf, a tap that would mean walking clockwise. */
export type WalkEnd = 'arrived' | 'blocked' | 'behind'

export interface Mover {
  readonly pos: Vec2
  readonly previous: Vec2           // before the last step, for drawing between steps
  readonly heading: number
  readonly previousHeading: number
  readonly speed: number            // metres per second really covered, so 0 against a wall
  readonly target: Vec2 | null
  walkTo(target: Vec2 | null): void
  teleport(to: Vec2, heading?: number): void
  setSpeed(mps: number): void
  /** One fixed step. `forwardHeading` is where "up" on the stick leads. Returns how a tap-to-walk ended, once. */
  update(dt: number, input: Pick<InputFrame, 'move' | 'walkTo'>, forwardHeading: number, world: World): WalkEnd | null
}

export function createMover(start: Vec2 & { heading?: number }, options: { speed?: number; radius?: number } = {}): Mover {
  const radius = options.radius ?? PILGRIM_RADIUS
  let top = options.speed ?? SPEED.walk
  let pos: Vec2 = { x: start.x, z: start.z }, previous = pos
  let heading = start.heading ?? 0, previousHeading = heading
  let velocity: Vec2 = { x: 0, z: 0 }
  let speed = 0
  let target: Vec2 | null = null
  let nearest = Infinity, stuck = 0

  const walkTo = (to: Vec2 | null): void => {
    target = to && { x: to.x, z: to.z }
    nearest = Infinity
    stuck = 0
  }

  /** Direction and metres left to the target, straight or around the ring. */
  const route = (to: Vec2, ring?: Ring): { x: number; z: number; left: number } | 'behind' => {
    const dx = to.x - pos.x, dz = to.z - pos.z, left = Math.hypot(dx, dz)
    if (!ring || left < NEAR) return { x: dx / (left || 1), z: dz / (left || 1), left }
    const gap = ringGap(pos, to, ring)
    if (gap < 0) return 'behind'
    const f = forward(ringForward(pos, ring))
    const inwards = clamp((ringScale(pos, ring) - ringScale(to, ring)) * Math.min(ring.rx, ring.rz), -0.6, 0.6)
    const x = f.x + f.z * inwards, z = f.z - f.x * inwards, size = Math.hypot(x, z)
    return { x: x / size, z: z / size, left: gap + NEAR }
  }

  return {
    get pos() { return pos },
    get previous() { return previous },
    get heading() { return heading },
    get previousHeading() { return previousHeading },
    get speed() { return speed },
    get target() { return target },
    walkTo,
    teleport(to, face) {
      pos = previous = { x: to.x, z: to.z }
      if (face !== undefined) heading = previousHeading = face
      velocity = { x: 0, z: 0 }
      speed = 0
      walkTo(null)
    },
    setSpeed(mps) { top = mps },
    update(dt, input, forwardHeading, world) {
      let ended: WalkEnd | null = null
      if (input.walkTo) walkTo(input.walkTo)
      const stick = steer(input.move, forwardHeading)
      const steering = Math.hypot(stick.x, stick.z) > 0.08
      if (steering) walkTo(null)

      let want: Vec2 = steering ? { x: stick.x * top, z: stick.z * top } : { x: 0, z: 0 }
      if (target) {
        const way = route(target, world.ring)
        if (way === 'behind') ended = way
        else {
          if (way.left < nearest - 0.005) {
            nearest = way.left
            stuck = 0
          } else stuck += dt
          if (way.left < ARRIVED) ended = 'arrived'
          else if (stuck >= GIVE_UP) ended = 'blocked'
          const pace = Math.min(top, way.left / SLOW_DOWN) // eases in, so it cannot overshoot and circle back
          if (!ended) want = { x: way.x * pace, z: way.z * pace }
        }
        if (ended) walkTo(null)
      }

      const wantSpeed = Math.hypot(want.x, want.z)
      const change = (top / (wantSpeed > 0 ? SPEED_UP : SLOW_DOWN)) * dt
      const dvx = want.x - velocity.x, dvz = want.z - velocity.z
      const share = Math.min(1, change / Math.max(1e-9, Math.hypot(dvx, dvz)))
      velocity = { x: velocity.x + dvx * share, z: velocity.z + dvz * share }

      previous = pos
      previousHeading = heading
      let next = resolve({ x: pos.x + velocity.x * dt, z: pos.z + velocity.z * dt }, radius, world.colliders, world.bounds)
      // A gap too narrow to stand in: stay put. If already stuck inside something, let resolve push out.
      const free = !overlaps(pos, radius, world.colliders)
      if (free && overlaps(next, radius, world.colliders)) next = pos
      const moved: Vec2 = { x: (next.x - pos.x) / dt, z: (next.z - pos.z) / dt }
      const kept = Math.hypot(moved.x, moved.z)
      const headway = (moved.x * want.x + moved.z * want.z) / (wantSpeed || 1)
      const held = free && wantSpeed > top * 0.3 && headway < top * HOLD && velocity.x * want.x + velocity.z * want.z > 0
      if (!held) pos = next
      speed = held ? 0 : Math.min(kept, top)
      // Keep only the speed that survived the wall, or it would build up and shoot out at the corner.
      if (!held && kept < Math.hypot(velocity.x, velocity.z)) velocity = moved

      if (wantSpeed > 0.05) {
        heading = wrapAngle(heading + clamp(wrapAngle(headingOf(want.x, want.z) - heading), -TURN * dt, TURN * dt))
      }
      return ended
    },
  }
}
