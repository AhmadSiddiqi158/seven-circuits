import type { PerspectiveCamera } from 'three'
import type { Collider, PlaceMap, Vec2 } from '../types.ts'
import { castSegment } from './collision.ts'
import { clamp, damp, forward, lerp, smoothstep, wrapAngle } from './maths.ts'

// Metres from the pilgrim, in the frame of the direction of travel. In tawaf the Kaaba is on the inward (left) side.
type Shot = { fov: number; behind: number; outside: number; height: number; ahead: number; inward: number; lookUp: number }
const SHOTS: Record<'follow' | 'travel', { portrait: Shot; landscape: Shot }> = {
  follow: {
    portrait: { fov: 68, behind: 8.5, outside: 0, height: 5.4, ahead: 5, inward: 0, lookUp: 1.2 },
    landscape: { fov: 50, behind: 8, outside: 0, height: 4.8, ahead: 5, inward: 0, lookUp: 1.2 },
  },
  travel: {
    portrait: { fov: 68, behind: 8.5, outside: 3.2, height: 5.4, ahead: 5, inward: 3, lookUp: 1.2 },
    landscape: { fov: 50, behind: 8, outside: 4, height: 4.8, ahead: 5, inward: 2.5, lookUp: 1.8 },
  },
}
const mix = (a: Shot, b: Shot, t: number): Shot =>
  Object.fromEntries(Object.entries(a).map(([k, v]) => [k, lerp(v, b[k as keyof Shot], t)])) as Shot

const ZOOM = { min: 5 / 8, max: 12 / 8 }
const LIFT = { min: 0.12, max: 1.25 }   // angle up from the ground to the camera
const LOOK_LIMIT = Math.PI / 3          // manual look in travel mode
const HOLD_LOOK = 2                     // seconds of walking before a manual look is let go
const FOLLOW = 7                        // position easing: about 0.35 s to catch up
const NEAREST = 0.25                    // never further than there is room for: a wall may be right behind the pilgrim
const STILL_LIFT = 0.95
// Thin things such as poles would make the camera bounce as they pass, so it ignores them.
const THIN = 0.8

export type Walker = {
  pos: Vec2; heading: number; speed: number
  /** Walking by itself (tap to walk, with the group). The camera then turns freely, as nothing is steered by it. */
  auto?: boolean
}
export interface FollowCamera {
  /** Where "up" on the stick leads outside tawaf: pass it to Mover.update. */
  readonly moveYaw: number
  /** Drag, in radians. */
  turn(look: { x: number; y: number }): void
  /** Wheel steps; positive moves away. Landscape only. */
  zoom(steps: number): void
  /** Lets go of a manual look and faces the way the pilgrim does. */
  recentre(): void
  /** Things taller than the camera (5 m). Leave out low walls, which it sees over. */
  setColliders(tall: readonly Collider[]): void
  /** Direction of travel for tawaf, given every frame, or null for the normal camera. The change takes 0.5 s. */
  setTravel(heading: number | null): void
  /** A fixed high view that fits this rectangle, seen from its +z side, or null. */
  setStill(area: PlaceMap['bounds'] | null): void
  /** Jumps into place at once, for a new scene or a teleport. */
  snap(walker: Walker): void
  update(dt: number, walker: Walker): void
  setReducedMotion(on: boolean): void
}

export function createCamera(camera: PerspectiveCamera, options: { reducedMotion?: boolean } = {}): FollowCamera {
  let calm = options.reducedMotion ?? false
  let tall: readonly Collider[] = []
  let travel: number | null = null, still: PlaceMap['bounds'] | null = null
  let yaw = 0
  let turned = 0            // travel mode: manual look, away from the direction of travel
  let joining = 0           // travel mode: what is left of the turn into it
  let tawaf = 0             // 0 follow shot, 1 travel shot
  let lift = 0, zoom = 1, pull = 1
  let walked = HOLD_LOOK, recentring = false
  let at: Vec2 = { x: 0, z: 0 }

  const shot = (): Shot => {
    const upright = smoothstep(1 / camera.aspect, 1, 1.5)
    const pick = (kind: keyof typeof SHOTS): Shot => mix(SHOTS[kind].landscape, SHOTS[kind].portrait, upright)
    const s = mix(pick('follow'), pick('travel'), tawaf)
    const reach = Math.hypot(s.behind, s.height), rest = Math.atan2(s.height, s.behind)
    const up = clamp(rest + lift, LIFT.min, LIFT.max)
    const size = lerp(zoom, 1, upright)
    return {
      ...s, behind: Math.cos(up) * reach * size, height: Math.sin(up) * reach * size, outside: s.outside * size,
      ahead: s.ahead * (Math.cos(up) / Math.cos(rest)), // looking down from above should not aim past the pilgrim
    }
  }
  const spot = (behind: number, aside: number): Vec2 => {
    const f = forward(yaw)
    return { x: at.x - f.x * behind - f.z * aside, z: at.z - f.z * behind + f.x * aside }
  }
  const room = (s: Shot): number => castSegment(at, spot(s.behind, s.outside), tall, 0.35)

  const place = (s: Shot): void => {
    const behind = Math.min(s.behind, Math.max(NEAREST, s.behind * pull)), height = s.height * lerp(1.15, 1, pull)
    const from = spot(behind, s.outside * pull)
    // Pushed close, the camera looks down steeply. It then aims nearer, so the pilgrim stays at the same height on the screen.
    const drop = Math.atan2(s.height, s.behind) - Math.atan2(s.height - s.lookUp, s.behind + s.ahead)
    const near = pull === 1 ? 1 : ((height - s.lookUp) / Math.tan(Math.atan2(height, behind) - drop) - behind) / s.ahead
    const to = spot(-s.ahead * near, -s.inward * near)
    if (camera.fov !== s.fov) {
      camera.fov = s.fov
      camera.updateProjectionMatrix()
    }
    camera.position.set(from.x, height, from.z)
    camera.lookAt(to.x, s.lookUp, to.z)
  }

  const placeStill = (area: PlaceMap['bounds']): void => {
    const x = (area.minX + area.maxX) / 2, z = (area.minZ + area.maxZ) / 2
    const fov = 50
    const high = Math.tan((fov * Math.PI) / 360) * 0.92, wide = high * camera.aspect
    const s = Math.sin(STILL_LIFT), c = Math.cos(STILL_LIFT)
    let far = 5
    for (const px of [area.minX, area.maxX]) for (const pz of [area.minZ, area.maxZ]) {
      const right = Math.abs(px - x), up = Math.abs(-(pz - z) * s), beyond = -(pz - z) * c
      far = Math.max(far, right / wide - beyond, up / high - beyond)
    }
    camera.fov = fov
    camera.updateProjectionMatrix()
    camera.position.set(x, s * far, z + c * far)
    camera.lookAt(x, 0, z)
  }

  const settle = (walker: Walker): void => {
    at = { x: walker.pos.x, z: walker.pos.z }
    yaw = travel ?? walker.heading
    turned = joining = lift = 0
    tawaf = travel === null ? 0 : 1
    walked = HOLD_LOOK
    recentring = false
  }

  return {
    get moveYaw() { return still ? Math.PI : yaw },
    turn(look) {
      if (look.x === 0 && look.y === 0) return
      if (travel === null) yaw = wrapAngle(yaw - look.x)
      else turned = clamp(turned - look.x, -LOOK_LIMIT, LOOK_LIMIT)
      lift = clamp(lift + look.y, -0.45, 0.7)
      walked = 0
      recentring = false
    },
    zoom(steps) { zoom = clamp(zoom * 1.1 ** steps, ZOOM.min, ZOOM.max) },
    recentre() { recentring = true },
    setColliders(colliders) {
      tall = colliders.filter((c) => (c.shape === 'circle' ? c.r : Math.max(c.halfX, c.halfZ)) >= THIN)
    },
    setTravel(heading) {
      if (heading !== null && travel === null) {
        joining = wrapAngle(yaw - heading)
        turned = 0
      }
      travel = heading
    },
    setStill(area) { still = area },
    setReducedMotion(on) { calm = on },
    snap(walker) {
      settle(walker)
      if (still) return placeStill(still)
      const s = shot()
      pull = room(s)
      place(s)
    },
    update(dt, walker) {
      if (still) return placeStill(still)
      const { pos, heading, speed } = walker
      const ease = (rate: number): number => (calm ? 1 : damp(rate, dt))
      if (speed > 0.5) walked += dt
      const letGo = walked >= HOLD_LOOK || recentring
      at = { x: lerp(at.x, pos.x, ease(FOLLOW)), z: lerp(at.z, pos.z, ease(FOLLOW)) }
      tawaf = lerp(tawaf, travel === null ? 0 : 1, ease(6))
      if (letGo) lift = lerp(lift, 0, ease(1.5))

      if (travel !== null) {
        // Turn exactly as fast as the ring does. Chasing it instead would leave the view swaying behind.
        joining = lerp(joining, 0, ease(6))
        if (letGo) turned = lerp(turned, 0, ease(2.5))
        yaw = wrapAngle(travel + turned + joining)
      } else if (recentring) {
        yaw = wrapAngle(yaw + wrapAngle(heading - yaw) * ease(6))
        if (Math.abs(wrapAngle(heading - yaw)) < 0.02) recentring = false
      } else if (letGo && !calm) {
        const gap = wrapAngle(heading - yaw)
        // While steering, the stick turns with the view. Following a sideways walk closely would spin both in circles.
        const willing = walker.auto ? 1 : 1 - 0.75 * smoothstep(Math.abs(gap), 0.9, 1.6) - 0.25 * smoothstep(Math.abs(gap), 1.8, 2.6)
        yaw = wrapAngle(yaw + clamp(gap * 1.8, -1.3, 1.3) * willing * smoothstep(speed, 0.4, 2) * dt)
      }
      const s = shot()
      const space = room(s)
      pull = lerp(pull, space, ease(space < pull ? 12 : 2))
      place(s)
    },
  }
}
