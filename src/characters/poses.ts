// Poses and walking as plain numbers, so they can be blended and tested. No Three.js here.
import type { Pose } from '../types.ts'
import { clamp, lerp, smoothstep } from '../engine/maths.ts'
import { waist, type Body } from './body.ts'

const DEG = Math.PI / 180

/**
 * Angles are in radians. Legs are measured from straight down, whatever the back does.
 * Hands are wrist positions from the middle of the chest at shoulder height, in arm lengths:
 * [outwards, up, forwards]. Outwards is the hand's own side, so both arms use the same numbers.
 */
export type Leg = { thigh: number; knee: number; foot: number; splay: number }
export type Arm = {
  out: number; up: number; front: number
  elbowOut: number; elbowUp: number; elbowFront: number   // which way the elbow points
  roll: number                                            // 0: palm faces the body. 90: palm to the thumb's side
  flex: number                                            // hand bent towards its back
}
export type Shape = {
  lean: number; bend: number; twist: number               // hips and back tipped forwards, back turned
  nod: number; look: number                               // head, on top of the back
  lie: number                                             // 1: lying on the right side
  legL: Leg; legR: Leg; armL: Arm; armR: Arm
}

const leg = (thigh = 0, knee = 0, foot = 0, splay = 2): Leg => ({ thigh: thigh * DEG, knee: knee * DEG, foot: foot * DEG, splay: splay * DEG })
const arm = (out: number, up: number, front: number, elbow: [number, number, number], roll = 0, flex = 0): Arm => ({
  out, up, front, elbowOut: elbow[0], elbowUp: elbow[1], elbowFront: elbow[2], roll: roll * DEG, flex: flex * DEG,
})
const HANG = arm(0.445, -0.965, 0.09, [0.22, 0, -1], -12, 4)
const base = (over: Partial<Shape> = {}): Shape => ({
  lean: 0, bend: 0, twist: 0, nod: 0, look: 0, lie: 0, legL: leg(), legR: leg(), armL: HANG, armR: HANG, ...over,
})
const both = (a: Arm): Pick<Shape, 'armL' | 'armR'> => ({ armL: a, armR: a })
const legs = (l: Leg): Pick<Shape, 'legL' | 'legR'> => ({ legL: l, legR: l })

/** Turns a point given from the hips (metres: outwards, up, forwards) into chest numbers for an arm. */
function fromHips(b: Body, lean: number, bend: number, p: [number, number, number]): [number, number, number] {
  const spine = waist(b), total = lean + bend, reach = b.upper + b.fore
  const y = p[1] - Math.cos(lean) * spine, z = p[2] - Math.sin(lean) * spine
  const up = y * Math.cos(total) + z * Math.sin(total), front = z * Math.cos(total) - y * Math.sin(total)
  return [p[0] / reach, (up - (b.shoulder - spine)) / reach, front / reach]
}

const KNEE = 0.05 // height of the knee joint when kneeling, before scaling

function kneeling(b: Body): { sit: Leg; down: Leg; seat: number; high: number } {
  const knee = KNEE * b.girth, seat = 0.2 * b.girth
  const sit = Math.acos(clamp((seat - knee) / b.thigh, 0, 1)) / DEG
  return { sit: leg(sit, sit + 88, 172, 5), down: leg(3, 3 + 101, 78, 3), seat, high: knee + b.thigh * Math.cos(3 * DEG) }
}

/** One or more shapes to pass through, with the seconds each takes to reach. The last one is held. */
export type Clip = { shape: Shape; seconds: number }[]
export const THROW_RELEASE = 0.46 // seconds after setPose('throw') when the pebble leaves the hand

export function clipFor(pose: Pose, b: Body): Clip {
  switch (pose) {
    case 'stand': return [{ shape: base(), seconds: 0.4 }]
    case 'handsRaised': return [{ seconds: 0.55, shape: base({ nod: -6 * DEG, ...both(arm(0.23, -0.12, 0.58, [0.12, -1, -0.2], 78, 6)) }) }]
    case 'pray': return [{ seconds: 0.55, shape: base({
      nod: 17 * DEG,
      armL: arm(0.2, -0.5, 0.29, [1, -0.45, -0.3], -8, -14), armR: arm(0.16, -0.45, 0.35, [1, -0.45, -0.3], -8, -14),
    }) }]
    case 'bow': {
      const lean = 52 * DEG, bend = 32 * DEG
      const [out, up, front] = fromHips(b, lean, bend, [b.hipWidth * 1.85, -b.thigh * 0.74, 0.15 * b.girth])
      return [{ seconds: 0.7, shape: base({ lean, bend, nod: -10 * DEG, ...legs(leg(7, 0, 0)), ...both(arm(out, up, front, [1, -0.5, -0.2], -82, 34)) }) }]
    }
    case 'prostrate': {
      const { down, high } = kneeling(b)
      const lean = 90 * DEG, bend = 28 * DEG
      const ahead = Math.sin(lean) * waist(b) + Math.sin(lean + bend) * (b.trunk - waist(b))
      const [out, up, front] = fromHips(b, lean, bend, [b.shoulderWidth * 1.3, 0.05 * b.girth - high, ahead + 0.06 * b.girth])
      return [{ seconds: 1, shape: base({ lean, bend, nod: -9 * DEG, ...legs(down), ...both(arm(out, up, front, [0.36, -0.95, -0.3], -88, 40)) }) }]
    }
    case 'sit': {
      const { sit, seat } = kneeling(b)
      const [out, up, front] = fromHips(b, 3 * DEG, 5 * DEG, [b.hipWidth * 1.35, 0.13 * b.girth - seat * 0.55, b.thigh * 0.62])
      return [{ seconds: 0.9, shape: base({ lean: 3 * DEG, bend: 5 * DEG, nod: 10 * DEG, ...legs(sit), ...both(arm(out, up, front, [0.8, -0.3, -0.8], -80, 14)) }) }]
    }
    case 'drink': {
      const mouth = (b.height - b.head * 0.86 - b.hip - b.shoulder) / (b.upper + b.fore)
      return [{ seconds: 0.6, shape: base({ nod: -9 * DEG, armR: arm(0.07, mouth + 0.035, 0.48, [0.7, -1, 0.15], 40, -8) }) }]
    }
    case 'point': return [{ seconds: 0.4, shape: base({ nod: -3 * DEG, armR: arm(0.42, 0.14, 0.9, [0.6, -1, 0], -84, 62) }) }]
    case 'greet': return [{ seconds: 0.45, shape: base({ nod: 9 * DEG, armR: arm(0.02, -0.2, 0.36, [1, -0.55, -0.3], -8, -14) }) }]
    case 'pickUp': {
      const lean = 48 * DEG, bend = 28 * DEG
      const crouch = { legL: leg(72, 112, -2, 6), legR: leg(28, 98, 42, 4) }
      const hips = b.ankle + b.shin * Math.cos(40 * DEG) + b.thigh * Math.cos(72 * DEG)
      const [out, up, front] = fromHips(b, lean, bend, [b.shoulderWidth * 0.9, 0.13 * b.girth - hips, 0.42 * b.girth])
      const low = base({ lean, bend, nod: -8 * DEG, ...crouch, armR: arm(out, up, front, [0.7, 0.2, -1], -20, 0), armL: arm(0.42, -0.72, 0.42, [1, 0, -0.6], -40, 10) })
      return [{ shape: low, seconds: 0.45 }, { shape: low, seconds: 0.08 }, { shape: base(), seconds: 0.42 }]
    }
    case 'throw': {
      const step = { legL: leg(15, 5, 0, 3), legR: leg(-15, 4, 14, 3) }
      return [
        { seconds: 0.3, shape: base({ twist: -22 * DEG, bend: -5 * DEG, look: 18 * DEG, ...step, armR: arm(0.62, 0.36, -0.12, [1, 0.1, -0.4], 10, 20), armL: arm(0.36, -0.35, 0.72, [0.8, -1, 0], -40, 0) }) },
        { seconds: 0.18, shape: base({ twist: 16 * DEG, bend: 9 * DEG, look: -12 * DEG, ...step, armR: arm(0.36, 0.26, 0.9, [1, 0, -0.2], -40, -10), armL: arm(0.5, -0.8, 0.2, [0.6, 0, -1]) }) },
        { seconds: 0.14, shape: base({ twist: 20 * DEG, bend: 11 * DEG, look: -14 * DEG, ...step, armR: arm(0.2, -0.45, 0.75, [1, 0, -0.4], -30, -10) }) },
        { seconds: 0.38, shape: base() },
      ]
    }
    case 'sleep': return [{ seconds: 1.3, shape: base({
      lie: 1, bend: 12 * DEG, nod: 6 * DEG, legL: leg(48, 62, 18, 0), legR: leg(34, 50, 18, 0),
      armR: arm(0.24, 0.24, 0.5, [0.1, -0.7, 1], -10, 0), armL: arm(0.34, -0.62, 0.5, [1, -0.3, -0.2], -40, 0),
    }) }]
  }
}
/** Sitting on a chair, for people in wheelchairs. Not one of the game's own poses. */
export function seated(b: Body): Shape {
  const [out, up, front] = fromHips(b, 0, 0, [b.hipWidth * 1.4, 0.12 * b.girth, b.thigh * 0.6])
  return base({ nod: 3 * DEG, ...legs(leg(86, 84, 0, 3)), ...both(arm(out, up, front, [0.9, -0.4, -0.6], -80, 10)) })
}
/** Poses in which the feet are free to walk. */
export const UPRIGHT: ReadonlySet<Pose> = new Set(['stand', 'greet', 'handsRaised', 'pray', 'drink', 'point', 'throw'])

/** In place of a loop over named fields: every shape has the same nesting, so blending can walk through it. */
export function mix<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number') return lerp(a, b as number, t) as T
  const out: Record<string, unknown> = {}
  for (const key in a) out[key] = mix(a[key], b[key], t)
  return out as T
}

// Walking

export type Step = { z: number; y: number; foot: number }  // ankle from below the hip, and the foot's tilt (toes down is positive)
export type Gait = {
  stride: number                                // metres the legs cover in one full cycle of both feet
  rate: number                                  // cycles a second
  ground: number                                // share of the cycle each foot is down: over a half is a walk, never a run
  lift: number
}

/**
 * The map moves faster than life, so above about 1.6 m/s the legs keep a calm walk and the feet slide a little.
 * Brisk (4.2) and hurrying (4.6) look quicker; time passing (6.8) is the calm walk again.
 */
export function gaitFor(speed: number, b: Body): Gait {
  const legs = b.hip / 0.86
  const quick = smoothstep(speed, 3.5, 4.6) * (1 - smoothstep(speed, 4.8, 6.4))
  const stride = Math.min(1.5 + 0.12 * quick, 0.7 + 0.5 * speed) * legs
  return {
    stride,
    rate: Math.min(speed / stride, 1.05 + 0.22 * quick),
    ground: 0.58 - 0.03 * quick,
    lift: (0.03 + 0.01 * quick) * legs,
  }
}

/** Where one foot is at a point in its cycle (0 to 1). On the ground it moves back evenly. */
export function footAt(phase: number, gait: Gait, b: Body): Step {
  const p = ((phase % 1) + 1) % 1
  const reach = gait.stride * gait.ground                     // travelled while the foot is down
  const toe = 0.13 * b.girth
  // The heel lifts at the end of the step by turning about the ball of the foot, which stays where it is.
  const onGround = (q: number): Step => {
    const tilt = 0.72 * smoothstep(q, 0.62, 1.05) - 0.22 * (1 - smoothstep(q, 0, 0.16))
    const pivot = tilt > 0 ? toe : -0.05 * b.girth            // the toes when lifting, the heel when landing
    const z = reach * (0.42 - q)
    return {
      z: z + pivot - (Math.cos(tilt) * pivot - Math.sin(tilt) * b.ankle),
      y: Math.cos(tilt) * b.ankle + Math.sin(tilt) * pivot,
      foot: tilt,
    }
  }
  if (p < gait.ground) return onGround(p / gait.ground)
  const q = (p - gait.ground) / (1 - gait.ground)
  const from = onGround(1), to = onGround(0)
  const s = q * q * (3 - 2 * q)
  return {
    z: lerp(from.z, to.z, s),
    y: lerp(from.y, to.y, s) + gait.lift * Math.sin(Math.PI * q),
    foot: lerp(from.foot, to.foot, smoothstep(q, 0.1, 0.85)),
  }
}

/** Bends a leg so that the ankle reaches a point below the hip. */
export function reachLeg(hipHeight: number, step: Step, b: Body, splay: number): Leg {
  const down = hipHeight - step.y
  const far = clamp(Math.hypot(down, step.z), 0.1, (b.thigh + b.shin) * 0.9995)
  const cosKnee = (b.thigh ** 2 + b.shin ** 2 - far ** 2) / (2 * b.thigh * b.shin)
  const cosHip = (b.thigh ** 2 + far ** 2 - b.shin ** 2) / (2 * b.thigh * far)
  return {
    thigh: Math.atan2(step.z, down) + Math.acos(clamp(cosHip, -1, 1)),
    knee: Math.PI - Math.acos(clamp(cosKnee, -1, 1)),
    foot: step.foot, splay,
  }
}

/** The body rides over the standing leg, which stays nearly straight, and sinks a little as the next foot lands. */
export function walkingHip(phase: number, gait: Gait, b: Body): number {
  const long = (b.thigh + b.shin) * 0.992
  const over = (at: number): number => {
    let height = b.hip - 0.01
    for (const half of [0, 0.5]) {
      const p = (((at + half) % 1) + 1) % 1
      if (p > gait.ground) continue
      const foot = footAt(p, gait, b)
      height = Math.min(height, foot.y + Math.sqrt(Math.max(0.01, long ** 2 - foot.z ** 2)))
    }
    return height
  }
  // The average of nearby moments, so that the body never jerks.
  let sum = 0
  for (let i = -3; i <= 3; i++) sum += over(phase + i * 0.025)
  return sum / 7
}
