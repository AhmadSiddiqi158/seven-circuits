// Open country: uneven ground, rocks, a stony border and hills on the horizon. For places without a building round them.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, IcosahedronGeometry, Matrix4, MeshLambertMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace,
  type ColorRepresentation, type InstancedMesh, type Vector3,
} from 'three'
import type { PlaceMap, Vec2 } from '../../types.ts'
import type { Hour } from './hours.ts'
import { Batch, placed, type Kit } from './kit.ts'
import { block } from './shapes.ts'
import { seeded } from './textures.ts'

export type Noise = (x: number, z: number) => number
/** Soft, repeatable bumps from -1 to 1, about one per metre. Divide the position to make them wider. */
export function noise(seed: number): Noise {
  const corner = (x: number, z: number) => {
    let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1)
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
    return ((h ^ (h >>> 13)) >>> 0) / 2147483648 - 1
  }
  return (x, z) => {
    const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0
    const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz)
    const near = corner(x0, z0) * (1 - sx) + corner(x0 + 1, z0) * sx, far = corner(x0, z0 + 1) * (1 - sx) + corner(x0 + 1, z0 + 1) * sx
    return near * (1 - sz) + far * sz
  }
}

export type GritOptions = { size: number; seed: number; grains: number; stones: number; largest: number; base?: number }
/** Sand with grit and small stones, each with a lit and a shaded side. Pale, because it tints the colour below it.
 * `base` is the brightness of the sand: a lower one lets the stones stand out as the lighter thing. */
export function gritTexture({ size, seed, grains, stones, largest, base = 236 }: GritOptions): CanvasTexture {
  const image = document.createElement('canvas')
  image.width = image.height = size
  const pen = image.getContext('2d')!, random = seeded(seed), unit = size / 1024
  pen.fillStyle = `rgb(${base}, ${base - 2}, ${base - 5})`
  pen.fillRect(0, 0, size, size)
  // Whatever crosses an edge is drawn again on the other side, so the repeats meet without a seam.
  const wrapped = (x: number, y: number, reach: number, draw: (x: number, y: number) => void) => {
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      if (x + ox > -reach && x + ox < size + reach && y + oy > -reach && y + oy < size + reach) draw(x + ox, y + oy)
    }
  }
  const spot = (x: number, y: number, rx: number, ry: number, turn: number, colour: string) => {
    pen.fillStyle = colour
    pen.beginPath()
    pen.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2)
    pen.fill()
  }
  for (let i = 0; i < 70; i++) {
    const r = (40 + random() * 90) * unit, light = random() > 0.5
    wrapped(random() * size, random() * size, r, (x, y) => {
      const soft = pen.createRadialGradient(x, y, 0, x, y, r)
      soft.addColorStop(0, light ? 'rgba(255, 253, 248, 0.4)' : 'rgba(176, 166, 154, 0.22)')
      soft.addColorStop(1, light ? 'rgba(255, 253, 248, 0)' : 'rgba(176, 166, 154, 0)')
      pen.fillStyle = soft
      pen.fillRect(x - r, y - r, r * 2, r * 2)
    })
  }
  for (let i = 0; i < grains; i++) {
    const r = (0.7 + random() * 1.5) * unit
    spot(random() * size, random() * size, r, r, 0, random() > 0.45 ? `rgba(128, 114, 98, ${0.2 + random() * 0.35})` : 'rgba(255, 255, 255, 0.55)')
  }
  for (let i = 0; i < stones; i++) {
    const r = (1.8 + random() ** 5 * largest) * unit, flat = 0.6 + random() * 0.35, turn = random() * Math.PI
    const level = Math.min(250, base - 26 + Math.round(random() * 74)), warm = Math.round(random() * 22)
    wrapped(random() * size, random() * size, r * 2, (x, y) => {
      spot(x + r * 0.32, y + r * 0.36, r * 1.05, r * flat * 1.05, turn, 'rgba(84, 72, 62, 0.38)')
      spot(x, y, r, r * flat, turn, `rgb(${level}, ${level - warm / 2}, ${level - warm})`)
      spot(x - r * 0.2, y - r * 0.22, r * 0.55, r * flat * 0.5, turn, 'rgba(255, 255, 255, 0.4)')
    })
  }
  const texture = new CanvasTexture(image)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 8
  return texture
}

export type GroundOptions = {
  hour: Hour; fine: boolean; map: CanvasTexture
  /** Metres covered by one repeat of the texture. */
  across: number
  /** Level ground up to this far from the middle. Beyond it the land starts to roll. */
  level: number; roll: number
  colour(at: Vec2, into: Color): Color
  /** Extra light the ground gives back by itself. */
  glow?: number
}
/** One wide sheet of land. It is flat where people walk. */
export function addGround(kit: Kit, { hour, fine, map, across, level, roll, colour, glow = 0 }: GroundOptions): void {
  const sides = fine ? 80 : 56, bumps = noise(91)
  const radii = [0]
  while (radii.at(-1)! < level) radii.push(radii.at(-1)! + (fine ? 2.2 : 3.6))
  while (radii.at(-1)! < 290) radii.push(radii.at(-1)! * 1.17)
  const position: number[] = [], uv: number[] = [], paint: number[] = [], index: number[] = [], c = new Color()
  for (const [r, radius] of radii.entries()) for (let i = 0; i < sides; i++) {
    const a = ((i + (r % 2) / 2) / sides) * Math.PI * 2, x = Math.cos(a) * radius, z = -Math.sin(a) * radius
    const out = Math.min(1, Math.max(0, (radius - level) / 40))
    position.push(x, out * roll * (bumps(x / 31, z / 31) + 0.25 * bumps(x / 17, z / 17)), z)
    uv.push(x / across, -z / across)
    colour({ x, z }, c)
    paint.push(c.r, c.g, c.b)
    if (r === 0) continue
    const at = (ring: number, side: number) => ring * sides + ((side + sides) % sides), odd = r % 2
    index.push(at(r - 1, i), at(r, i), at(r, i + 1), at(r - 1, i), at(r, i + 1), at(r - 1, i + 1))
    if (odd) index.splice(-6, 6, at(r - 1, i), at(r, i), at(r - 1, i + 1), at(r, i), at(r, i + 1), at(r - 1, i + 1))
  }
  const shape = new BufferGeometry()
  shape.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  shape.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  shape.setAttribute('color', new BufferAttribute(new Float32Array(paint), 3))
  shape.setIndex(index)
  shape.computeVertexNormals()
  // The colour is given by the paint, and the light it gives back by itself follows both.
  const material = new MeshLambertMaterial({ map: kit.own(map), vertexColors: true, emissive: '#fff0d6', emissiveMap: map, emissiveIntensity: hour.floorGlow + glow })
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb;')
  }
  kit.mesh(shape, material, { name: 'ground', receive: true })
}

/** A stone about 1 m in radius, resting on y = 0 with its foot a little below. `flat` presses it down. */
export function rock(seed: number, { detail = 1, rough = 0.3, flat = 0.7, sink = 0.35 } = {}): BufferGeometry {
  const shape = new IcosahedronGeometry(1, detail), p = shape.getAttribute('position'), a = noise(seed), b = noise(seed + 50)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const out = 1 - rough / 2 + (rough / 2) * (a(x * 1.7 + 9, z * 1.7 + y * 2.3) + b(y * 1.9 + 4, x * 1.3 - z))
    p.setXYZ(i, x * out, Math.max(-0.12, (y * out + 1 - sink) * flat), z * out)
  }
  shape.deleteAttribute('uv')
  return shape
}
/** Lighter on top and darker at the foot, with a little difference between faces. */
export const rockTone = (p: Vector3, n: Vector3): number =>
  (0.78 + 0.2 * Math.max(0, n.y) + 0.1 * Math.min(1, Math.max(0, p.y))) * (1 + 0.07 * Math.sin(p.x * 13 + p.z * 17 + p.y * 7))

/** Gives every copy in a mesh its own tint. */
export function tint(mesh: InstancedMesh | null, colours: readonly ColorRepresentation[], random: () => number): void {
  if (!mesh) return
  const c = new Color()
  for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, c.set(colours[Math.floor(random() * colours.length)]!).multiplyScalar(0.88 + random() * 0.24))
}

/** Places for the stones along the edge of a map, just outside it. `open` leaves gaps for a road. */
export function edgeStones(bounds: PlaceMap['bounds'], random: () => number, open: (at: Vec2) => boolean): Matrix4[] {
  const { minX, maxX, minZ, maxZ } = bounds, spots: Matrix4[] = []
  for (const [ax, az, bx, bz] of [[minX, minZ, maxX, minZ], [maxX, minZ, maxX, maxZ], [maxX, maxZ, minX, maxZ], [minX, maxZ, minX, minZ]] as const) {
    const length = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / length, uz = (bz - az) / length
    for (let s = 0; s < length;) {
      const size = 0.4 + random() * 0.32, out = size * 0.75 + random() * 0.12
      s += size
      // Turning right along each side, the land beyond is on the left.
      const at = { x: ax + ux * s + uz * out, z: az + uz * s - ux * out }
      if (!open(at)) spots.push(placed({ ...at, turn: random() * 6.28, scale: [size * 1.15, size * (0.85 + random() * 0.5), size] }))
      s += size * 0.92
    }
  }
  return spots
}

/** A chain of bare hills all round. Several of them at different distances give depth. */
export function addHills(far: Batch, { radius, height, swing, seed, colour, steps }: { radius: number; height: number; swing: number; seed: number; colour: ColorRepresentation; steps: number }): void {
  const n = noise(seed), rows = [[-10, 0], [6, 0.42], [16, 0.78], [26, 1], [44, 0.6]] as const, position: number[] = []
  const point = (i: number, row: number) => {
    const s = i % steps, a = (s / steps) * Math.PI * 2, x = Math.cos(a), z = -Math.sin(a), [out, up] = rows[row]!
    const top = Math.max(height * 0.5, height + swing * (n(x * 3.1 + 7, z * 3.1) + 0.55 * n(x * 8, z * 8) + 0.3 * n(x * 19, z * 19)))
    const spur = 9 * n(x * 11 + row * 0.4, z * 11), r = radius + out + (row === 0 ? 0 : spur)
    return [x * r, row === 0 ? -2 : Math.max(0, top * (up + 0.13 * n(x * 23 + row * 5, z * 23))), z * r]
  }
  for (let i = 0; i < steps; i++) for (let row = 0; row + 1 < rows.length; row++) {
    const a = point(i, row), b = point(i + 1, row), c = point(i + 1, row + 1), d = point(i, row + 1)
    position.push(...(i + row) % 2 ? [...a, ...c, ...b, ...a, ...d, ...c] : [...a, ...d, ...b, ...b, ...d, ...c])
  }
  far.add(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3)), colour,
    { tone: (p) => 0.9 + 0.12 * Math.min(1, p.y / height) + 0.06 * n(p.x / 6, p.z / 6 + p.y / 5) })
}

/** An asphalt road along x with worn edges. It leaves the map at both ends, where concrete blocks close it. */
export function addRoad(ground: Batch, things: Batch, z: number, width: number, bounds: PlaceMap['bounds'], colours: { road: ColorRepresentation; line: ColorRepresentation }): void {
  const lay = (w: number, d: number, x: number, dz: number, y: number, colour: ColorRepresentation, level = 1) =>
    ground.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z + dz), colour, { tone: () => level })
  const parts = 24, long = 260 / parts
  for (let i = 0; i < parts; i++) lay(long, width, (i + 0.5) * long - 130, 0, 0.006, colours.road, 0.97 + 0.03 * Math.sin(i * 2.4))
  for (const side of [-1, 1]) lay(260, 0.12, 0, side * (width / 2 - 0.25), 0.014, colours.line)
  for (const x of [bounds.minX - 0.4, bounds.maxX + 0.4]) for (let i = 0; i < 3; i++) {
    const at = { x, z: z + (i - 1) * (width / 3 + 0.1), turn: Math.PI / 2 }, w = width / 3 - 0.15
    things.add(block(w, 0.3, 0.62), '#cfc8bb', { at })
    things.add(block(w, 0.5, 0.34), i % 2 ? '#e8c14a' : '#e4dfd4', { at: { ...at, y: 0.3 } })
  }
}
