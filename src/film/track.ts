// Where the pilgrim is and which way they face at any second of a shot. Pure.
import { forward, headingOf, lerpAngle, smoothstep } from '../engine/maths.ts'
import { ringPoint } from '../engine/ring.ts'
import { findRoute } from '../journey/route.ts'
import type { PlaceMap, Vec2 } from '../types.ts'
import type { Shot } from './film.ts'

const PACE = 1.7
const TURN = 0.7                                                    // seconds to turn round after walking
const AHEAD = 0.7                                                   // metres looked along the path, which rounds its corners

export type Spot = { pos: Vec2; heading: number; speed: number }
export type Track = {
  readonly metres: number
  at(seconds: number): Spot
  /** The heading averaged over about two seconds, for a camera that turns gently. */
  easy(seconds: number): number
}

/** `fastest`: women and girls never hurry, so the film does not make them. */
export function trackOf(shot: Shot, map: PlaceMap, fastest = Infinity): Track {
  const { walk } = shot
  const pace = Math.min(shot.pace ?? PACE, fastest)
  const ring = 'ring' in walk ? walk.ring : null
  const stops = ring ? [] : (walk as readonly string[])
  const zone = map.zones[stops.at(-1)?.split(/[+-]/)[0] ?? '']
  const points = ring ? circuits(map, ring) : through(map, stops)

  const marks = [0]
  for (let i = 1; i < points.length; i++) marks.push(marks[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z))
  const metres = marks.at(-1)!
  const on = (d: number): Vec2 => {
    const far = Math.min(metres, Math.max(0, d))
    const i = Math.max(1, marks.findIndex((m, n) => n > 0 && m >= far))
    const a = points[i - 1]!, b = points[i] ?? a
    const t = (far - marks[i - 1]!) / ((marks[i] ?? 0) - marks[i - 1]! || 1)
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }
  }
  const along = (d: number): number => {
    const a = on(d - AHEAD), b = on(d + AHEAD)
    return headingOf(b.x - a.x, b.z - a.z)
  }
  const last = points.at(-1)!
  const faced = shot.face ? stopIn(map, shot.face) : zone?.face
  const rest = faced ? headingOf(faced.x - last.x, faced.z - last.z) : metres > 0 ? along(metres) : map.spawn.heading

  const at = (seconds: number): Spot => {
    if (metres < 0.01) return { pos: last, heading: rest, speed: 0 }
    const arrives = metres / pace
    if (seconds < arrives) return { pos: on(seconds * pace), heading: along(seconds * pace), speed: pace }
    return { pos: last, heading: lerpAngle(along(metres), rest, smoothstep(seconds - arrives, 0, TURN)), speed: 0 }
  }
  return {
    metres, at,
    easy(seconds) {
      let x = 0, z = 0
      for (let i = -4; i <= 4; i++) {
        const f = forward(at(Math.max(0, seconds + i * 0.25)).heading)
        x += f.x
        z += f.z
      }
      return headingOf(x, z)
    },
  }
}

function circuits(map: PlaceMap, [from, to]: readonly [number, number]): Vec2[] {
  const { circuit, zones } = map
  if (!circuit) throw new Error(`No circuit in ${map.id}`)
  const line = zones.start!
  const begin = Math.atan2(-(line.z - circuit.ring.z) / circuit.ring.rz, (line.x - circuit.ring.x) / circuit.ring.rx)
  const count = Math.max(2, Math.ceil((to - from) * 96))
  return Array.from({ length: count + 1 }, (_, i) => ringPoint(begin + (from + ((to - from) * i) / count) * Math.PI * 2, circuit.ring))
}
function through(map: PlaceMap, stops: readonly string[]): Vec2[] {
  const places = stops.map((s) => stopIn(map, s))
  return places.flatMap((p, i) => (i === 0 ? [p] : findRoute(map, places[i - 1]!, p).slice(1)))
}
/** Reads a stop: `wash`, `wash+0.6,0` or `@0,10`. */
export function stopIn(map: PlaceMap, stop: string): Vec2 {
  const [, name = '', x = '0', z = '0'] = /^(@|\w+)(?:\+?(-?[\d.]+),(-?[\d.]+))?$/.exec(stop) ?? []
  const zone = name === '@' ? { x: 0, z: 0 } : map.zones[name]
  if (!zone) throw new Error(`No ${stop} in ${map.id}`)
  return { x: zone.x + Number(x), z: zone.z + Number(z) }
}

export type Point = [x: number, y: number, z: number]
export type Lens = { from: Point; to: Point }
/** Where the camera is. `part` runs from 0 to 1 over the shot. */
export function lensOf({ view }: Shot, { pos, heading }: Pick<Spot, 'pos' | 'heading'>, part: number, ground = 0): Lens {
  const angle = view.angle + (view.sweep ?? 0) * part
  const away = forward(heading - (angle * Math.PI) / 180), ahead = forward(heading)
  const { outside = 0, inward = 0, ahead: along = 0 } = view
  return {
    from: [pos.x + away.x * view.far - ahead.z * outside, ground + view.high, pos.z + away.z * view.far + ahead.x * outside],
    to: [pos.x + ahead.x * along + ahead.z * inward, ground + view.aim, pos.z + ahead.z * along - ahead.x * inward],
  }
}
