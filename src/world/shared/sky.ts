// Things far up in the sky: thin clouds, a low sun and more stars. The sky's colours belong to src/engine/renderer.ts.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, NormalBlending, Points, PointsMaterial, type ColorRepresentation,
} from 'three'
import type { Kit } from './kit.ts'
import { seeded } from './textures.ts'

const FAR = 385
/** Direction `turn` is measured from straight ahead (-z), to the right. */
const onSky = (turn: number, up: number, r = FAR): [number, number, number] =>
  [Math.sin(turn) * Math.cos(up) * r, Math.sin(up) * r, -Math.cos(turn) * Math.cos(up) * r]

type Soft = { position: number[]; colour: number[] }
/** An oval that fades out to its edge. */
function oval({ position, colour }: Soft, turn: number, up: number, wide: number, high: number, slant: number, c: Color, strength: number, sides: number, stops: readonly (readonly [number, number])[]): void {
  const put = (r: number, a: number, level: number) => {
    const dx = Math.cos(a) * wide * r, dy = Math.sin(a) * high * r
    position.push(...onSky(turn + dx / Math.cos(up), up + dy + dx * slant))
    colour.push(c.r, c.g, c.b, level * strength)
  }
  for (let i = 0; i < sides; i++) for (let s = 0; s + 1 < stops.length; s++) {
    const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2, [r0, l0] = stops[s]!, [r1, l1] = stops[s + 1]!
    put(r0, a, l0); put(r1, a, l1); put(r1, b, l1)
    put(r0, a, l0); put(r1, b, l1); put(r0, b, l0)
  }
}
const build = ({ position, colour }: Soft): BufferGeometry => new BufferGeometry()
  .setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  .setAttribute('color', new BufferAttribute(new Float32Array(colour), 4))
const SOFT = [[0, 1], [0.3, 0.72], [0.62, 0.26], [1, 0]] as const
const paint = (add: boolean): MeshBasicMaterial => new MeshBasicMaterial({
  vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: DoubleSide, blending: add ? AdditiveBlending : NormalBlending,
})

export type CloudOptions = { seed: number; count: number; low: ColorRepresentation; high: ColorRepresentation; strength: number; from?: number; to?: number }
/** Long, thin clouds. `low` colours the ones near the horizon. */
export function addClouds(kit: Kit, { seed, count, low, high, strength, from = 0.1, to = 0.5 }: CloudOptions): void {
  const random = seeded(seed), soft: Soft = { position: [], colour: [] }, bottom = new Color(low), top = new Color(high), c = new Color()
  for (let i = 0; i < count; i++) {
    const t = random() ** 1.4, up = from + (to - from) * t, turn = (i / count) * 6.283 + random() * 0.5, wide = 0.16 + random() * 0.24
    c.copy(bottom).lerp(top, t)
    for (let part = 0; part < 3; part++) {
      const share = 1 - part * 0.17
      oval(soft, turn + (random() - 0.5) * wide * 1.4, up + (random() - 0.5) * 0.035, wide * share * (0.6 + random() * 0.4), 0.011 + random() * 0.017, 0.04 * (random() - 0.5), c, strength * (0.6 + random() * 0.4), 12, SOFT)
    }
  }
  const mesh = kit.mesh(build(soft), paint(false), { name: 'clouds', order: -6 })
  if (mesh) mesh.frustumCulled = false
}

/** A low evening sun with its glow. `set(1)` puts it well above the hills and `set(0)` behind them. */
export function addLowSun(kit: Kit, turn: number, highest: number, lowest: number): { set(height: number): void } {
  const disc: Soft = { position: [], colour: [] }, glow: Soft = { position: [], colour: [] }
  oval(disc, 0, 0, 0.036, 0.036, 0, new Color('#fff0c4'), 1, 36, [[0, 1], [0.86, 1], [1, 0]])
  oval(glow, 0, 0, 0.62, 0.3, 0, new Color('#ff9a4a'), 0.36, 32, SOFT)
  oval(glow, 0, 0, 0.2, 0.16, 0, new Color('#ffc36a'), 0.42, 28, SOFT)
  const root = new Group()
  root.name = 'low-sun'
  const bright = kit.own(paint(false)), around = kit.own(paint(true))
  const parts = [[disc, bright, -8], [glow, around, -7]] as const
  for (const [soft, material, order] of parts) {
    const mesh = new Mesh(kit.own(build(soft)), material)
    mesh.renderOrder = order
    mesh.frustumCulled = false
    root.add(mesh)
  }
  root.rotation.order = 'YXZ'
  kit.root.add(root)
  const white = new Color('#ffffff'), red = new Color('#ff9c5c')
  return {
    set(height) {
      root.rotation.set(lowest + (highest - lowest) * height, -turn, 0)
      bright.color.copy(red).lerp(white, Math.min(1, height * 1.1))
      around.opacity = 0.62 + 0.38 * height
    },
  }
}

/** Many small stars, closer together along one band across the sky. */
export function addStars(kit: Kit, count: number, strength = 1): void {
  const random = seeded(77), position: number[] = [], colour: number[] = []
  for (let i = 0; i < count; i++) {
    const inBand = i % 5 < 2, turn = random() * 6.283
    let up = Math.asin(0.08 + random() ** 1.6 * 0.9)
    if (inBand) up = 0.72 + 0.5 * Math.sin(turn + 0.6) + (random() + random() - 1) * 0.24
    if (up < 0.09) continue
    const level = (0.4 + random() ** 3 * 0.6) * (inBand ? 0.62 : 1) * strength, warm = random()
    position.push(...onSky(turn, up))
    colour.push(level * (0.82 + warm * 0.18), level * 0.9, level * (1.05 - warm * 0.2))
  }
  const shape = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3)).setAttribute('color', new BufferAttribute(new Float32Array(colour), 3))
  const stars = new Points(kit.own(shape), kit.own(new PointsMaterial({
    vertexColors: true, size: 1.8, sizeAttenuation: false, fog: false, depthWrite: false, transparent: true, blending: AdditiveBlending, toneMapped: false,
  })))
  stars.name = 'stars'
  stars.renderOrder = -8
  stars.frustumCulled = false
  kit.root.add(stars)
}
