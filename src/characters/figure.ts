// Shapes of the head, body and clothes. All sizes are for an average man and scale with the body.
import { Vector3 } from 'three'
import { clamp, lerp, smoothstep } from '../engine/maths.ts'
import { J, type Body } from './body.ts'
import { headCentre } from './rig.ts'
import { Sculpt, type Corner, type Tint } from './sculpt.ts'

export type Garment = 'dress' | 'coat' | 'longShirt' | 'top' | 'ihram' | 'ihramShoulder'
export type Look = {
  garment: Garment
  hair: 'short' | 'curly' | 'covered'       // covered: wears a headscarf
  beard?: 'short' | 'full'
  flag?: boolean
}
/** How finely to divide the shapes: 1 is smoothest. Below 0.5 small features are left out, for the crowd. */
export type Detail = number
const CROWD = 0.5

const DEG = Math.PI / 180
const TAU = Math.PI * 2
const bump = (v: number, middle: number, width: number): number => Math.exp(-(((v - middle) / width) ** 2))

/** Smooth curve through [position, value...] rows. */
function curve(rows: readonly (readonly number[])[]): (v: number) => number[] {
  return (v) => {
    let i = 1
    while (i < rows.length - 1 && rows[i]![0]! < v) i++
    const a = rows[i - 1]!, b = rows[i]!
    const t = smoothstep(v, a[0]!, b[0]!) * 0.5 + clamp((v - a[0]!) / (b[0]! - a[0]!), 0, 1) * 0.5
    return a.slice(1).map((n, k) => lerp(n, b[k + 1]!, t))
  }
}

// Height up the trunk (0 hips, 1 neck): half width, half depth, middle forwards.
const TRUNK = curve([
  [-0.1, 0.15, 0.115, -0.005], [0.05, 0.155, 0.118, -0.005], [0.25, 0.145, 0.106, 0], [0.5, 0.162, 0.113, 0.002],
  [0.7, 0.18, 0.116, 0], [0.82, 0.186, 0.108, -0.004], [0.89, 0.168, 0.096, -0.008], [0.945, 0.128, 0.08, -0.009], [0.985, 0.082, 0.068, -0.006], [1.01, 0.06, 0.06, -0.003], [1.08, 0.054, 0.056, 0.002],
])
export function trunkAt(b: Body, turn: number, up: number, off = 0): Corner {
  const [rx, rz, cz] = TRUNK(up) as [number, number, number]
  const g = b.girth, wide = b.shoulderWidth / (0.172 * g)
  const share = smoothstep(up, 0.05, 0.38)
  return {
    x: (rx * g * wide + off) * Math.sin(turn), y: b.hip + up * b.trunk, z: cz * g + (rz * g + off) * Math.cos(turn),
    joint: J.pelvis, other: J.chest, share,
  }
}

/** The surface of a shirt, dress or ihram cloth: over the chest it lies on the body, below it hangs straight. */
export function clothAt(b: Body, garment: Garment, turn: number, up: number, off: number): Corner {
  const c = trunkAt(b, turn, up, off)
  const hang = trunkAt(b, turn, 0.68, off)
  const t = smoothstep(0.7 - up, 0, 0.16) * (garment === 'dress' || garment === 'coat' ? 0.9 : 0.7)
  return { ...c, x: lerp(c.x, hang.x, t), z: lerp(c.z, hang.z, t) }
}

/** A point on the face or skull. Angles are in degrees: turn 0 is the nose, up 0 is eye level. */
function headAt(b: Body, turn: number, up: number, off = 0): Vector3 {
  const h = b.head, a = turn * DEG, e = up * DEG
  const x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = Math.cos(a) * Math.cos(e)
  const jaw = 1 - 0.24 * smoothstep(-y, 0.05, 1)
  const chin = 0.05 * h * bump(up, -52, 16) * Math.max(0, z) ** 2
  const front = z > 0 ? 0.415 : 0.445
  return headCentre(b).add(new Vector3(x * (h * 0.385 * jaw + off), y * (h * 0.5 + off), z * (h * front + off) + chin))
}
const corner = (p: Vector3, more: Partial<Corner> = {}): Corner => ({ x: p.x, y: p.y, z: p.z, ...more })

export function sculptPerson(b: Body, look: Look, detail: Detail): Sculpt {
  const s = new Sculpt()
  const n = (count: number, least = 4): number => Math.max(detail < CROWD ? Math.ceil(least * 0.7) : least, Math.round(count * detail))
  head(s, b, look, n, detail)
  trunk(s, b, look, n, detail)
  for (const side of [1, -1] as const) {
    arm(s, b, look, n, side, detail)
    legAndFoot(s, b, look, n, side, detail)
  }
  if (look.hair === 'covered') scarf(s, b, n)
  return s
}
type Count = (count: number, least?: number) => number

function head(s: Sculpt, b: Body, look: Look, n: Count, detail: Detail): void {
  const h = b.head, joint = J.head
  const covered = look.hair === 'covered', crowd = detail < CROWD
  s.grid({
    tint: 'skin', across: n(22, 10), down: n(15, 7), closed: true, joint,
    // Under a scarf, or the crowd's coarse hair, the skull is drawn a little smaller, so it cannot show through.
    at: (u, v) => corner(headAt(b, u * 360, 90 - v * 180, covered && (Math.cos(u * TAU) < 0.3 || v < 0.24) ? -0.13 * h : crowd && Math.cos(u * TAU) < 0 ? -0.05 * h : 0), { shade: 1 - 0.1 * smoothstep(v, 0.72, 1) }),
  })
  // Neck
  s.grid({
    tint: 'skin', across: n(12, 6), down: 3, closed: true,
    at: (u, v) => {
      const a = u * TAU, r = lerp(0.05, 0.058, v) * b.girth
      return {
        x: Math.sin(a) * r, z: Math.cos(a) * r + lerp(0.004, -0.004, v), y: lerp(b.height - h * 0.86, b.hip + b.trunk * 0.95, v),
        joint: J.head, other: J.chest, share: v, shade: lerp(0.86, 1, v),
      }
    },
  })
  const facing = (turn: number, up: number): Vector3 => headAt(b, turn, up, 0.05).sub(headAt(b, turn, up)).normalize()
  const child = b.head / b.height > 0.18
  for (const side of [1, -1]) {
    const eye = headAt(b, side * 22, -1, -0.001)
    const w = h * (child ? 0.052 : 0.046), tall = h * (child ? 0.074 : 0.062)
    s.blob('dark', eye, [w, tall, h * 0.022], J.eyes, { facing: facing(side * 16, -1), sides: crowd ? 4 : 10 })
    if (crowd) continue
    const glint = headAt(b, side * 22 + 3.4, 4.2, h * 0.017)
    s.blob('light', glint, [h * 0.012, h * 0.012, h * 0.008], J.eyes, { facing: facing(side * 16, 0), sides: 5 })
    const brow = [11, 18, 26, 34].map((turn, i) => headAt(b, side * turn, [15.5, 17, 16.6, 13][i]!, 0.0015))
    s.cord('hair', brow, (v) => h * (0.015 - 0.007 * v), joint, 5, 4)
    if (!covered) {
      s.blob('skin', headAt(b, side * 93, -4, 0.002), [h * 0.045, h * 0.1, h * 0.065], joint, { facing: new Vector3(side, 0, 0.25), sides: 7, shade: 0.95 })
    }
  }
  if (crowd) {
    if (!covered) cap(s, b, n)
    if (look.beard) beard(s, b, n, look.beard)
    return
  }
  // Nose: a bridge that widens to a soft tip
  const nose = child ? 0.72 : covered ? 0.85 : 1
  s.cord('skin', [headAt(b, 0, 1, -h * 0.02), headAt(b, 0, -6, -h * 0.004), headAt(b, 0, -13, h * 0.018 * nose), headAt(b, 0, -18, -h * 0.004)], (v) => h * nose * (0.024 + 0.022 * bump(v, 0.68, 0.32)), joint, 8, 6)
  // A small, closed smile
  const smile = [-15, -9, 0, 9, 15].map((turn, i) => headAt(b, turn, [-31.5, -35, -36.5, -35, -31.5][i]!, 0.001))
  s.cord('lip', smile, (v) => h * (0.005 + 0.0065 * Math.sin(Math.PI * v)), joint, 5, 8)
  if (look.beard) beard(s, b, n, look.beard)
  if (look.hair === 'short') cap(s, b, n)
  if (look.hair === 'curly') {
    cap(s, b, n)
    // Curls spread evenly over the scalp in a spiral.
    const count = n(64, 30)
    for (let i = 0; i < count; i++) {
      const up = Math.asin(1 - (i / count) * 1.45) / DEG, turn = (i * 137.5) % 360
      if (up < hairline(turn) + 5) continue
      const size = h * (0.1 + 0.02 * Math.sin(i * 7))
      s.blob('hair', headAt(b, turn, up, h * 0.045), [size, size, size], joint, { sides: 5, shade: 0.88 + 0.2 * Math.abs(Math.sin(i * 3)) })
    }
  }
}

/** Lowest point of the hair, in degrees, for a direction around the head. */
function hairline(turn: number): number {
  const a = Math.abs(((turn + 540) % 360) - 180)
  if (a < 62) return lerp(43, 33, smoothstep(a, 25, 62))
  if (a < 82) return lerp(33, 0, smoothstep(a, 62, 82))
  if (a < 108) return lerp(0, 12, bump(a, 95, 9))
  return lerp(0, -34, smoothstep(a, 108, 140))
}
function cap(s: Sculpt, b: Body, n: Count): void {
  s.grid({
    tint: 'hair', across: n(30, 12), down: n(8, 4), closed: true, joint: J.head,
    at: (u, v) => {
      const low = hairline(u * 360), up = lerp(90, low, v)
      const thick = b.head * 0.055 * Math.sqrt(1 - v * v * 0.999) + 0.0008
      return corner(headAt(b, u * 360, up, thick), { shade: 1 - 0.14 * v })
    },
  })
}
function beard(s: Sculpt, b: Body, n: Count, kind: 'short' | 'full'): void {
  const full = kind === 'full'
  s.grid({
    tint: 'hair', across: n(24, 10), down: n(7, 4), joint: J.head,
    at: (u, v) => {
      const turn = lerp(-86, 86, u), a = Math.abs(turn)
      const top = a < 20 ? lerp(-47, -40, smoothstep(a, 0, 20)) : a < 34 ? lerp(-40, -24, smoothstep(a, 20, 34)) : lerp(-24, 2, smoothstep(a, 44, 84))
      const low = lerp(-84, -26, smoothstep(a, 30, 86))
      const edge = Math.sqrt(Math.max(0, Math.sin(Math.PI * clamp(v, 0.001, 0.999)))) * Math.sqrt(Math.max(0, 1 - (a / 86) ** 6))
      const p = headAt(b, turn, lerp(top, low, v), b.head * (full ? 0.07 : 0.034) * edge + 0.0005)
      if (full) p.y -= b.head * 0.1 * smoothstep(v, 0.4, 1) * bump(turn, 0, 40)
      return corner(p)
    },
  })
  if (n(10, 1) < 5) return
  const lip = [-24, -13, 0, 13, 24].map((turn, i) => headAt(b, turn, [-34, -26, -23.5, -26, -34][i]!, 0.001))
  s.cord('hair', lip, (v) => b.head * (0.01 + 0.014 * Math.sin(Math.PI * v)), J.head, 5, 8)
}

function scarf(s: Sculpt, b: Body, n: Count): void {
  const h = b.head, g = b.girth
  // The hood runs from the opening around the face to the back of the head.
  const back = new Vector3(0, -0.12, -1).normalize()
  s.grid({
    tint: 'accent', across: n(26, 10), down: n(12, 6), closed: true, joint: J.head,
    at: (u, v) => {
      const a = u * TAU, up = Math.cos(a), side = Math.sin(a)
      const turn = side * 52, tilt = up > 0 ? up * 43 : up * 66
      const edge = new Vector3(Math.sin(turn * DEG) * Math.cos(tilt * DEG), Math.sin(tilt * DEG), Math.cos(turn * DEG) * Math.cos(tilt * DEG))
      const w = v < 0.12 ? 0 : (v - 0.12) / 0.88
      const d = edge.lerp(back, w ** 1.15).normalize()
      const off = v === 0 ? -0.012 : h * lerp(0.05, 0.075, Math.sin(Math.PI * Math.min(1, w * 1.3 + 0.1)))
      const p = headAt(b, Math.atan2(d.x, d.z) / DEG, Math.asin(d.y) / DEG, off)
      // Below the ears it hangs outwards to the neck cloth and does not follow the jaw.
      const low = smoothstep(-d.y, 0.25, 0.9)
      p.x *= 1 + 0.12 * low
      return corner(p, { shade: v === 0 ? 0.72 : 1 - 0.08 * low })
    },
  })
  // Neck, shoulders and chest
  const DRAPE = curve([[0, 0.066, 0.07, 0.012], [0.16, 0.082, 0.082, 0.004], [0.34, 0.118, 0.1, -0.004], [0.48, 0.182, 0.13, -0.006], [0.64, 0.238, 0.15, -0.004], [0.8, 0.25, 0.162, 0], [1, 0.254, 0.17, 0.002]])
  const collar = b.hip + b.trunk * 0.985
  s.grid({
    tint: 'accent', across: n(34, 12), down: n(11, 6), closed: true,
    at: (u, v) => {
      const a = u * TAU, front = Math.cos(a), side = Math.sin(a) ** 2
      const [rx, rz, cz] = DRAPE(v) as [number, number, number]
      const wide = b.shoulderWidth / (0.172 * g)
      const fold = Math.sin(a * 9 + 1.2 + v * 1.5) * 0.006 * smoothstep(v, 0.4, 1)
      const drop = lerp(0.26, 0.37, Math.max(0, front) ** 2 + 0.55 * Math.max(0, -front) ** 2) * (b.trunk / 0.51)
      // Over the shoulders the cloth stays high before it falls; at the front and back it falls at once.
      const w = Math.max(0, (v - 0.34) / 0.66) ** lerp(1.05, 2, side)
      const sideways = smoothstep(side * v, 0.3, 0.8)
      return {
        x: (rx * g * wide + fold) * Math.sin(a), y: v < 0.34 ? lerp(b.height - h * 0.9, collar, v / 0.34) : collar - drop * w,
        z: cz * g + (rz * g + fold) * front,
        joint: J.chest, ...(v < 0.3 ? { other: J.head, share: 1 - v / 0.3 } : { other: Math.sin(a) > 0 ? J.armL : J.armR, share: 0.5 * sideways }),
        shade: (1 + fold * 14) * lerp(0.84, 1, smoothstep(v, 0, 0.35)),
      }
    },
  })
}

function trunk(s: Sculpt, b: Body, look: Look, n: Count, detail: Detail): void {
  const across = n(24, 10)
  const ihram = look.garment === 'ihram' || look.garment === 'ihramShoulder'
  if (ihram) {
    const bare = look.garment === 'ihramShoulder' // otherwise the cloth covers all but the neck and a little of the chest
    s.grid({ tint: 'skin', across, down: n(bare ? 7 : 5, 3), closed: true, at: (u, v) => trunkAt(b, u * TAU, lerp(1.02, bare ? 0.42 : 0.64, v), Math.cos(u * TAU) < 0.1 && !bare ? -0.014 * v ** 0.3 : 0) })
    if (bare) sheetUnderTheArm(s, b, n)
    else sheetOverBothShoulders(s, b, n, detail)
    return
  }
  s.grid({
    tint: 'main', across, down: n(9, 5), closed: true,
    at: (u, v) => {
      const a = u * TAU, fold = Math.sin(a * 7 + 0.6) * 0.004 * bump(v, 0.55, 0.25)
      return { ...clothAt(b, look.garment, a, lerp(0.985, 0.32, v), v === 0 ? -0.004 : 0.014 + fold), shade: (v === 0 ? 0.8 : 1) + fold * 12 }
    },
  })
  if (look.garment === 'longShirt') {
    // A plain placket, so the front is not one flat colour
    const points = Array.from({ length: 7 }, (_, i) => clothAt(b, look.garment, 0, 0.93 - i * 0.07, 0.015))
    s.cord('main', points.map((c) => new Vector3(0, c.y, c.z)), () => 0.006 * b.girth, J.chest, 4, 6, 0.75)
  }
}

/** The upper sheet of ihram with the right shoulder bare: under the right arm, both ends over the left shoulder. */
function sheetUnderTheArm(s: Sculpt, b: Body, n: Count): void {
  const g = b.girth, across = n(36, 14)
  // Top edge, by direction. Sin is positive on the person's left.
  const topAt = (a: number): number =>
    lerp(0.6, 0.965, smoothstep(Math.sin(a), -0.75, 0.62)) - 0.03 * Math.max(0, Math.cos(a)) * bump(Math.sin(a), 0, 0.5)
  const sheet = (off: number, from: number, to: number, low: (a: number) => number, high: (a: number) => number, down: number): void => s.grid({
    tint: 'main', across: Math.abs(to - from) >= TAU - 0.01 ? across : Math.max(8, Math.round(across * Math.abs(to - from) / TAU)),
    down, closed: Math.abs(to - from) >= TAU - 0.01,
    at: (u, v) => {
      const a = lerp(from, to, u), top = high(a)
      const w = v < 0.1 ? 0 : (v - 0.1) / 0.9
      const up = lerp(top, low(a), w)
      // Folds fan out from the left shoulder, where the cloth is gathered.
      const fold = Math.sin((a * 4 + up * 9) * 1.6) * 0.0055 * smoothstep(w, 0.02, 0.3)
      return { ...clothAt(b, 'ihramShoulder', a, up, v === 0 ? -0.004 : (off + fold) * g), shade: v === 0 ? 0.7 : 1 + fold * 15 - 0.05 * w }
    },
  })
  sheet(0.025, 0, TAU, (a) => -0.02 - 0.05 * Math.cos(a * 2 + 0.6), topAt, n(12, 6))
  // The loose end, laid over the front to the left shoulder
  sheet(0.039, 0.1, 1.15, (a) => 0.16 + 0.1 * a, (a) => topAt(a) - 0.005, n(9, 5))
  sheet(0.039, Math.PI - 0.95, Math.PI - 0.05, (a) => 0.3 + 0.08 * (Math.PI - a), (a) => topAt(a) - 0.005, n(8, 5))
  s.grid({
    tint: 'main', across: n(18, 8), down: n(9, 5), closed: true,
    at: (u, v) => {
      // Three rows round off the shoulder, then the cloth hangs and widens.
      const rows = n(9, 5), row = Math.round(v * rows) - 3, w = Math.max(0, row / (rows - 3))
      const a = u * TAU, ball = row < 0 ? (-row / 3) * (Math.PI / 2) : 0
      const fold = Math.sin(a * 5 + 1) * 0.006 * w
      const r = (lerp(0.067, 0.092, w) + fold) * g * Math.cos(ball)
      const down = w * (b.upper * 0.98 - 0.03 * g * Math.cos(a)) - 0.067 * g * Math.sin(ball)
      return {
        x: b.shoulderWidth - 0.006 * g + Math.sin(a) * r, y: b.hip + b.shoulder - down, z: Math.cos(a) * r * lerp(1, 1.12, w) - 0.004 * g,
        joint: J.armL,
        ...(w < 0.15 ? { other: J.chest, share: 0.3 * (1 - w / 0.15) } : { other: J.foreL, share: smoothstep(down, b.upper - 0.05, b.upper + 0.05) * 0.8 }),
        shade: 1 + fold * 14 - 0.06 * w,
      }
    },
  })
}

// Down the hanging sheet, from the neck (0) to its lower edge (1): half width, half depth.
const SHAWL = curve([[0, 0.088, 0.076], [0.14, 0.134, 0.122], [0.28, 0.196, 0.142], [0.45, 0.247, 0.153], [0.7, 0.262, 0.158], [1, 0.276, 0.166]])
/** The upper sheet where it hangs from both shoulders like a wide shawl, over the back and the upper arms. */
function shawlAt(b: Body, a: number, w: number, off = 0): Corner {
  const g = b.girth, front = Math.cos(a), side = Math.sin(a) ** 2
  const [rx, rz] = SHAWL(w) as [number, number]
  const wide = b.shoulderWidth / (0.172 * g)
  const fold = (Math.sin(a * 11 + 0.7) * 0.6 + Math.sin(a * 6 - 1 + w * 2) * 0.4) * 0.0095 * smoothstep(w, 0.15, 0.8)
  // It hangs to the hips, and is lifted to the elbows only in front of the arms, where the forearms come out.
  const low = Math.max(smoothstep(front, 0.78, 0.95), smoothstep(-front, -0.55, 0.5))
  const drop = lerp(b.trunk * 0.975 - b.shoulder + b.upper * 1.02, b.trunk * 0.96, low)
  const share = 0.85 * smoothstep(side, 0.12, 0.62) * smoothstep(w, 0.28, 0.75)
  return {
    x: (rx * wide + off + fold) * g * Math.sin(a), z: (rz + off + fold) * g * front - 0.002 * g,
    y: b.hip + b.trunk * 0.975 + off * 0.8 * g * (1 - w) - drop * w ** lerp(1.05, 2.6, side),
    joint: J.chest, other: Math.sin(a) > 0 ? J.armL : J.armR, share,
    hips: (1 - share) * smoothstep(w, 0.55, 1),
    shade: 1 + fold * 19,
  }
}
/** Ihram is not sewn: one sheet round both shoulders, open in a V in front, with one end thrown over the left shoulder. */
function sheetOverBothShoulders(s: Sculpt, b: Body, n: Count, detail: Detail): void {
  const g = b.girth, crowd = detail < CROWD
  // A narrow dark line along each free edge shows that the cloth ends there.
  const edged = (v: number, steps: number): [at: number, shade: number] => {
    const i = Math.round(v * steps)
    return i === 0 ? [0, 0.72] : i === steps ? [1, 0.72] : [lerp(0.015, 0.985, (i - 1) / (steps - 2)), 1]
  }
  // The part of the sheet that lies on the chest, seen through the opening
  s.grid({
    tint: 'main', across: n(20, 8), down: n(7, 3),
    at: (u, v) => {
      const a = lerp(-1.8, 1.8, u), top = lerp(0.74, 0.96, clamp(Math.abs(a - 0.08) / 0.75, 0, 1))
      const fold = Math.sin(a * 7) * 0.004 * v
      return { ...clothAt(b, 'ihram', a, lerp(top, -0.03, v), (v === 0 ? 0.01 : 0.02 + fold) * g), shade: v === 0 ? 0.7 : 0.95 + fold * 12 }
    },
  })
  // Round the shoulders and down the back in one piece
  const across = n(38, 14), down = n(12, 7)
  s.grid({
    tint: 'main', across, down,
    at: (u, v) => {
      const [along, shade] = crowd ? [u, 1] : edged(u, across)
      const a = lerp(0.5, TAU - 0.5, along), row = Math.round(v * down)
      const c = shawlAt(b, a, Math.min(1, row / (down - 1)))
      // The last row turns the hem in, so the cloth looks thick.
      return row === down ? { ...c, x: c.x * 0.95, z: c.z * 0.93, shade: 0.6 } : { ...c, shade: c.shade! * shade }
    },
  })
  // The right end, across the chest, over the left shoulder and a little way down the back
  const upper = curve([[0, -1.2, 0.3], [0.18, -0.45, 0.42], [0.36, 0.3, 0.36], [0.52, 0.95, 0.2], [0.66, 1.57, 0.12], [0.8, 2.3, 0.2], [1, 2.85, 0.84]])
  const lower = curve([[0, -1.2, 0.93], [0.18, -0.45, 0.88], [0.36, 0.4, 0.74], [0.52, 1.0, 0.54], [0.66, 1.57, 0.42], [0.8, 1.95, 0.52], [1, 1.95, 1]])
  const long = n(26, 11), wide = n(7, 4)
  s.grid({
    tint: 'main', across: long, down: wide,
    at: (u, v) => {
      const [t, shade] = crowd ? [v, 1] : edged(v, wide)
      const [a0, w0] = upper(u) as [number, number], [a1, w1] = lower(u) as [number, number]
      const pleat = crowd ? 0 : Math.sin(t * 15) * 0.0035
      const c = shawlAt(b, lerp(a0, a1, t), lerp(w0, w1, t), 0.013 + pleat)
      return { ...c, shade: (u === 1 ? 0.75 : shade) * (1 + pleat * 26) }
    },
  })
}

function arm(s: Sculpt, b: Body, look: Look, n: Count, side: 1 | -1, detail: Detail): void {
  const g = b.girth, x = side * b.shoulderWidth, top = b.hip + b.shoulder
  const [upper, fore, hand] = side > 0 ? [J.armL, J.foreL, J.handL] : [J.armR, J.foreR, J.handR]
  const length = b.upper + b.fore
  const tube = (tint: Tint, from: number, to: number, radius: (d: number) => number, round: boolean, hem: number, down: number): void => s.grid({
    tint, across: n(12, 6), down: down + (round ? 3 : 0), closed: true,
    at: (u, v) => {
      // The first three rows round off the shoulder like a ball.
      const a = u * TAU, row = Math.round(v * (down + (round ? 3 : 0))) - (round ? 3 : 0)
      const d = lerp(from, to, Math.max(0, row / down)), ball = row < 0 ? (-row / 3) * (Math.PI / 2) : 0
      const end = row === down && hem > 0
      const r = (end ? hem : radius(d)) * Math.cos(ball), y = top - d + radius(0) * Math.sin(ball)
      return {
        x: x + Math.sin(a) * r, y, z: Math.cos(a) * r,
        joint: upper, ...(d < 0.05 ? { other: J.chest, share: 0.3 * (1 - d / 0.05) } : { other: fore, share: smoothstep(d, b.upper - 0.055 * g, b.upper + 0.055 * g) }),
        shade: end ? 0.7 : 1,
      }
    },
  })
  const skin = curve([[0, 0.05], [0.25, 0.049], [0.5, 0.039], [0.62, 0.04], [1, 0.0265]])
  const skinAt = (d: number): number => skin(d / length)[0]! * g
  const cloth: Partial<Record<Garment, [number, number, number]>> = { // sleeve length, radius at the shoulder and the hem
    dress: [length * 0.985, 0.06, 0.05], coat: [length * 0.96, 0.064, 0.056], longShirt: [length * 0.97, 0.055, 0.043], top: [b.upper * 0.82, 0.056, 0.062],
  }
  const sleeve = cloth[look.garment], crowd = detail < CROWD, covered = look.hair === 'covered'
  if (sleeve) {
    const [end, wide, hem] = sleeve
    // Under a scarf the top of the sleeve is narrower, so it stays below the scarf when the arm swings.
    const slim = (d: number): number => (covered ? lerp(0.74, 1, smoothstep(d, 0, 0.13 * g)) : 1)
    tube('main', 0, end, (d) => lerp(wide, hem, smoothstep(d / end, 0, 1)) * slim(d) * g, !crowd || !covered, skinAt(end) * 0.9, n(12, 5))
    if (!crowd) tube('skin', look.garment === 'top' ? end - 0.03 : length * 0.86, length, skinAt, false, 0, look.garment === 'top' ? n(8, 4) : 2)
  } else if (look.garment === 'ihram') tube('skin', b.upper * 0.6, length, skinAt, false, 0, crowd ? 3 : n(9, 5)) // the sheet covers the rest
  else tube('skin', 0, length, skinAt, true, 0, n(13, 6))

  // The palm faces the body, the thumb points forwards.
  const wrist = top - length, size = g * (b.head / b.height > 0.18 ? 1.02 : 1)
  const at = (across: number, down: number, front: number): Vector3 => new Vector3(x + side * across * size, wrist - down * size, front * size)
  if (crowd) {
    s.blob('skin', at(0, 0.07, 0.004), [0.018 * size, 0.082 * size, 0.036 * size], hand, { sides: 4 })
    return
  }
  s.grid({
    tint: 'skin', across: n(12, 8), down: 6, closed: true, joint: hand,
    at: (u, v) => {
      const a = u * TAU
      const round = v < 0.5 ? 1 : Math.sin(Math.PI * Math.min(v, 0.93)) ** 0.45
      const p = at(Math.sin(a) * lerp(0.0245, 0.013, v) * (v === 1 ? 0 : round), -0.012 + v * 0.105, Math.cos(a) * lerp(0.026, 0.038, smoothstep(v, 0, 0.6)) * (v === 1 ? 0 : round))
      return corner(p)
    },
  })
  const fingers: [number, number][] = [[0.0275, 0.066], [0.0095, 0.075], [-0.0085, 0.07], [-0.0255, 0.054]]
  for (const [front, long] of fingers) {
    s.cord('skin', [at(0, 0.076, front * 0.95), at(-0.002, 0.082 + long * 0.45, front), at(-0.012, 0.082 + long, front * 0.96)], (v) => (0.0098 - 0.0026 * v) * size, hand, 6, 3)
  }
  s.cord('skin', [at(0.002, 0.018, 0.02), at(-0.007, 0.048, 0.049), at(-0.013, 0.082, 0.058)], (v) => (0.0128 - 0.004 * v) * size, hand, 6, 3)

  if (look.flag && side > 0) {
    // Held upright in the fist when the arm is bent: the pole runs across the palm, and the flag flies above her head.
    s.cord('prop', [at(-0.022, 0.07, -0.16), at(-0.022, 0.07, 1.08)], () => 0.009, hand, 6, 2)
    s.grid({
      tint: 'accent', across: 8, down: 3, joint: hand,
      at: (u, v) => corner(at(-0.022 + u * 0.34, 0.07 + Math.sin(u * 5) * 0.02, lerp(1.06, 0.84, v)), { shade: 1 + Math.sin(u * 5 + 1) * 0.06 }),
    })
  }
}

function legAndFoot(s: Sculpt, b: Body, look: Look, n: Count, side: 1 | -1, detail: Detail): void {
  const g = b.girth, x = side * b.hipWidth
  const [thigh, shin, foot] = side > 0 ? [J.thighL, J.shinL, J.footL] : [J.thighR, J.shinR, J.footR]
  const trousers = look.garment === 'longShirt' || look.garment === 'top'
  const women = look.hair === 'covered'
  const knee = b.hip - b.thigh
  if (trousers) {
    // A long shirt always covers the knees, so the trousers under it start there and cannot show through.
    const top = look.garment === 'longShirt' ? b.hip - b.thigh * 1.04 : b.hip + 0.03
    s.grid({
      tint: 'under', across: n(12, 6), down: n(13, 7), closed: true,
      at: (u, v) => {
        const a = u * TAU, y = lerp(top, b.ankle + 0.012, Math.min(1, v * 1.04))
        const r = v === 1 ? 0.03 * g : lerp(0.084, 0.052, smoothstep(b.hip - y, 0, (b.hip - b.ankle) * 0.9)) * g
        return { x: x + Math.sin(a) * r, y, z: Math.cos(a) * r, joint: thigh, other: shin, share: smoothstep(knee - y, -0.06 * g, 0.06 * g), shade: v === 1 ? 0.7 : 1 }
      },
    })
  }
  const crowd = detail < CROWD
  // Only what the clothes leave bare, and a little more
  const calf = curve([[0, 0.047, 0], [0.3, 0.052, -0.012], [0.75, 0.034, -0.004], [1, 0.032, 0]])
  const bare = trousers || (crowd && !women) ? b.ankle + (trousers ? 0.05 : 0.15) : knee - 0.07 * g
  if (!(crowd && women)) s.grid({
    tint: women ? 'light' : 'skin', across: n(10, 6), down: n(7, 3), closed: true, joint: shin,
    at: (u, v) => {
      const a = u * TAU, [r, back] = calf(trousers ? 0.75 + v * 0.25 : v) as [number, number]
      return { x: x + Math.sin(a) * r * g, y: lerp(bare, b.ankle - 0.012, v), z: Math.cos(a) * r * g + back * g }
    },
  })
  const spot = (across: number, up: number, front: number): Vector3 => new Vector3(x + side * across * g, up * g, front * g)
  // Foot: half width and height along its length, from heel to toes
  const line = curve([[0, 0.022, 0.03, 0], [0.12, 0.034, 0.06, 0], [0.3, 0.036, 0.075, 0], [0.55, 0.041, 0.052, 0.002], [0.8, 0.045, 0.03, 0.005], [0.94, 0.04, 0.022, 0.004], [1, 0.024, 0.014, 0.002]])
  s.grid({
    tint: women ? 'light' : 'skin', across: n(10, 6), down: n(10, 4), closed: true, joint: foot,
    at: (u, v) => {
      const a = u * TAU, [w, tall, mid] = line(v) as [number, number, number]
      const end = v === 0 || v === 1 ? 0 : 1
      return corner(spot(-Math.sin(a) * w * end * side * -1 + mid, 0.017 + tall * (0.5 - 0.5 * Math.cos(a)) * (end || 0.6), lerp(-0.062, 0.162, v)))
    },
  })
  if (crowd) return
  // Sole
  s.grid({
    tint: 'shoe', across: n(16, 8), down: 4, closed: true, joint: foot, at: (u, v) => {
      const a = u * TAU, z = 0.052 - Math.cos(a) * 0.126, along = (z + 0.074) / 0.252
      const w = (line(clamp(along, 0.05, 0.95))[0]! + 0.008) * Math.abs(Math.sin(a)) ** 0.6 * Math.sign(Math.sin(a))
      const r = [0, 1, 1.02, 1, 0][Math.round(v * 4)]!, y = [0.019, 0.019, 0.01, 0.0015, 0.0015][Math.round(v * 4)]!
      return corner(spot(-w * r * side * -1 + 0.002, y, 0.052 + (z - 0.052) * r), { shade: v > 0.4 ? 0.8 : 1 })
    },
  })
  const over = (z: number, off: number): Vector3[] => {
    const [w, tall] = line((z + 0.062) / 0.224) as [number, number]
    return Array.from({ length: 9 }, (_, i) => {
      const a = lerp(-0.62, 0.62, i / 8) * Math.PI
      return spot(Math.sin(a) * (w + off), 0.017 + (tall + off) * (0.5 + 0.5 * Math.cos(a)), z)
    })
  }
  for (const z of [0.098, 0.03]) s.cord('shoe', over(z, 0.002), () => 0.0075 * g, foot, 4, 8)
}
