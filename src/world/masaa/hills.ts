// The floor, the ramps up to Safa and Marwah, their rocks and rails, and the light that falls through the arches.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, CylinderGeometry, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace, Shape, ShapeGeometry, SphereGeometry,
} from 'three'
import type { PlaceOptions } from '../../types.ts'
import { COLOURS } from '../haram/parts.ts'
import { noise, rock, rockTone } from '../shared/land.ts'
import { archCurve } from '../shared/shapes.ts'
import { marbleTexture, seeded } from '../shared/textures.ts'
import { ARCH, SCREEN_TOP, TOP } from './gallery.ts'
import type { Gallery } from './index.ts'
import { BAY, END, HAIR, HALF, HILL, POSTS, heightAt } from './layout.ts'

const EDGE = HALF + 0.34, ACROSS = 5.4

/** The walking floor as a grid that follows the ground height. `uv` is in metres, or 0 to 1 over the whole gallery. */
function sheet(whole: boolean, lift: number): BufferGeometry {
  const rows: number[] = []
  for (let z = -END; z < END; z += Math.abs(z + 0.01) > HILL.foot - 0.7 ? 0.5 : 2) rows.push(z)
  rows.push(END)
  const columns = Array.from({ length: 17 }, (_, i) => -EDGE + (i / 16) * EDGE * 2), position: number[] = [], uv: number[] = [], index: number[] = []
  rows.forEach((z, r) => columns.forEach((x, c) => {
    position.push(x, heightAt({ x, z }) + lift, z)
    uv.push(...(whole ? [(x + EDGE) / (EDGE * 2), 1 - (z + END) / (END * 2)] : [x / ACROSS, -z / ACROSS]))
    if (r === 0 || c === 0) return
    const w = columns.length, a = (r - 1) * w + c - 1, b = r * w + c - 1
    index.push(a, b, b + 1, a, b + 1, a + 1)
  }))
  const shape = new BufferGeometry()
  shape.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  shape.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  shape.setIndex(index)
  shape.computeVertexNormals()
  return shape
}

export function addFloor({ o: { kit, hour, fine, time, ground } }: Gallery): void {
  const marble = kit.own(marbleTexture({ size: fine ? 1024 : 512, tiles: 6, joint: COLOURS.joint, inlay: COLOURS.inlay, seed: 19 }))
  const stone = new MeshLambertMaterial({ map: marble, color: '#f3efe7', emissive: '#fff0d6', emissiveMap: marble, emissiveIntensity: hour.floorGlow })
  kit.mesh(sheet(false, 0), stone, { name: 'floor', receive: true })
  const { maxX, minZ, maxZ } = HAIR, hair = new PlaneGeometry(maxX - HALF + 0.4, maxZ - minZ).rotateX(-Math.PI / 2).translate((HALF + maxX) / 2, -0.004, (minZ + maxZ) / 2)
  const p = hair.getAttribute('position'), uv = hair.getAttribute('uv')
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / ACROSS, -p.getZ(i) / ACROSS)
  kit.mesh(hair, stone, { name: 'hair-room-floor', receive: true })
  kit.mesh(sheet(true, 0.012), new MeshBasicMaterial({
    map: kit.own(lightMap(time, fine)), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }), { name: 'fallen-light', order: 1 })

  // A quiet line of inlay between the two lanes, and one along each wall.
  const flat = (w: number, d: number, x: number, z: number, y: number, colour: string, turn = 0) =>
    ground.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), colour, { at: { x, y, z, turn } })
  const reach = HILL.foot - 0.3
  flat(0.34, reach * 2, 0, 0, 0.007, COLOURS.line)
  flat(0.2, reach * 2, 0, 0, 0.012, '#e9e0cf')
  for (let z = -27; z <= 27; z += 3) if (!POSTS.some((q) => Math.abs(q - z) < 0.8)) { flat(0.62, 0.62, 0, z, 0.015, COLOURS.warm, Math.PI / 4); flat(0.36, 0.36, 0, z, 0.02, '#f1e6d3', Math.PI / 4) }
  for (const side of [-1, 1]) flat(0.14, reach * 2, side * (HALF - 0.75), 0, 0.008, COLOURS.line)
}

const SUN: Record<PlaceOptions['time'], { from: [number, number, number]; dark: number }> = {     // as in src/engine/renderer.ts
  day: { from: [-0.55, 1, 0.5], dark: 0.3 }, dusk: { from: [-0.9, 0.55, 0.3], dark: 0.3 },
  dawn: { from: [0.9, 0.6, 0.35], dark: 0.24 }, night: { from: [0.5, 1, 0.55], dark: 0.2 },
}
/** The shadow of the walls and beams, drawn once. Real shadows only reach a few metres round the pilgrim, which would show in so long a room. */
function lightMap(time: PlaceOptions['time'], fine: boolean): CanvasTexture {
  const image = document.createElement('canvas'), unit = fine ? 20 : 11
  image.width = Math.round(EDGE * 2 * unit)
  image.height = Math.round(END * 2 * unit)
  const pen = image.getContext('2d')!, { from, dark } = SUN[time]
  pen.setTransform(unit, 0, 0, unit, EDGE * unit, END * unit)                     // from here on in metres
  const dx = -from[0] / from[1], dz = -from[2] / from[1], side = dx > 0 ? -1 : 1  // the wall between the floor and the sun
  const wall = side * EDGE, fall = (y: number) => wall + dx * y
  pen.fillStyle = `rgba(38, 30, 34, ${dark})`
  const start = side < 0 ? -END : HAIR.door.to                                     // the hair room lets light in beside Marwah
  pen.fillRect(Math.min(wall, fall(TOP)), start, Math.abs(dx * TOP), END - start)
  if (side < 0) {
    // Light through the open arches. The thick wall takes some of it away on one side.
    pen.globalCompositeOperation = 'destination-out'
    pen.fillStyle = '#000'
    const outline = [...archCurve({ ...ARCH, half: ARCH.half - 0.12 }, 10)]
    for (let z = -42 + BAY / 2; z < 42; z += BAY) {
      const low = Math.abs(z) > HILL.foot ? 2 : SCREEN_TOP
      pen.beginPath()
      pen.moveTo(fall(low), z - ARCH.half + 0.12 + dz * low)
      for (const p of outline) pen.lineTo(fall(p.y), z + p.x + dz * p.y)
      pen.lineTo(fall(low), z + ARCH.half - 0.12 + dz * low)
      pen.fill()
    }
    pen.globalCompositeOperation = 'source-over'
  }
  pen.fillStyle = `rgba(38, 30, 34, ${dark * 0.75})`
  for (let z = -36; z <= 36; z += 12) {
    const x = fall(TOP - 0.2)
    pen.fillRect(Math.min(x, -side * EDGE), z + dz * (TOP - 0.2) - 0.15, Math.abs(-side * EDGE - x), 0.3)
  }
  const fade = (x0: number, z0: number, x1: number, z1: number, strength: number, area: [number, number, number, number]) => {
    const soft = pen.createLinearGradient(x0, z0, x1, z1)
    for (const [t, a] of [[0, 1], [0.25, 0.58], [0.55, 0.22], [1, 0]] as const) soft.addColorStop(t, `rgba(42, 32, 24, ${a * strength})`)
    pen.fillStyle = soft
    pen.fillRect(...area)
  }
  fade(-EDGE, 0, -EDGE + 1.7, 0, 0.36, [-EDGE, -END, 1.7, END * 2])
  fade(EDGE, 0, EDGE - 1.7, 0, 0.36, [EDGE - 1.7, HAIR.door.to, 1.7, END - HAIR.door.to])
  for (const s of [-1, 1]) fade(0, s * HILL.rocks, 0, s * (HILL.rocks - 1.5), 0.4, [-EDGE, s > 0 ? HILL.rocks - 1.5 : -HILL.rocks, EDGE * 2, 1.5])
  // Fine grooves across the ramps, and a darker one where each begins and ends.
  for (const s of [-1, 1]) for (let z = HILL.foot; z <= HILL.top + 0.01; z += 0.5) {
    const end = z === HILL.foot || z > HILL.top - 0.1
    // At Marwah they fade where the floor slopes down to the hair room.
    const line = pen.createLinearGradient(-EDGE, 0, EDGE, 0), strength = end ? 0.6 : 0.26, stop = s < 0 ? 0.66 : 1
    line.addColorStop(0, `rgba(120, 96, 66, ${strength})`)
    line.addColorStop(stop, `rgba(120, 96, 66, ${strength})`)
    if (s < 0) line.addColorStop(0.92, 'rgba(120, 96, 66, 0)')
    pen.fillStyle = line
    pen.fillRect(-EDGE, s * z - (end ? 0.08 : 0.03), EDGE * 2, end ? 0.16 : 0.06)
  }
  const texture = new CanvasTexture(image)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** Rocks heaped behind a low rail. They are lowest in front, so the camera sees over them. */
export function addHill({ o: { metal, ground, fine }, sides }: Gallery, side: 1 | -1, colour: string): void {
  const { rocks } = side > 0 ? sides.safa : sides.marwah
  const random = seeded(side > 0 ? 3 : 8), n = noise(side > 0 ? 41 : 57), front = HILL.rocks + 0.35, deep = END - front
  const top = (x: number, t: number) => heightAt({ x, z: side * HILL.rocks }) * (1 - t) + t * 2.7 + 0.35 * n(x / 1.3, t * 4)
  const nx = 22, nz = 7, points: number[] = []
  const at = (i: number, j: number): [number, number, number] => {
    const x = -HALF - 0.3 + (i / nx) * (HALF * 2 + 0.6) + (i % nx && j % nz ? 0.22 * n(i * 3.1, j * 2.7) : 0), t = j / nz
    return [x, j === 0 ? 0 : top(x, t), side * (front + t * deep)]
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1)
    points.push(...(side > 0 ? [...a, ...c, ...b, ...a, ...d, ...c] : [...a, ...b, ...c, ...a, ...c, ...d]))
  }
  rocks.add(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3)), colour, { tone: (p) => 0.82 + 0.1 * n(p.x * 1.4, p.z * 1.4) + 0.05 * p.y })
  const count = fine ? 34 : 20
  for (let i = 0; i < count; i++) {
    const t = (i % 4) / 3, size = 0.55 + 0.55 * t + random() * 0.35, x = -HALF + 0.7 + ((i + random() * 0.6) / count) * (HALF * 2 - 1.3), z = front + size * 0.9 + t * Math.max(0, deep - size * 1.6)
    rocks.add(rock(i + (side > 0 ? 100 : 200), { detail: 1, rough: 0.42, flat: 0.8 }), colour, {
      at: { x, y: top(x, t * 0.8) - 0.35 * size, z: side * z, turn: random() * 6.28, scale: [size * (0.95 + random() * 0.35), size, size * 0.9] },
      tone: (p, q) => rockTone(p, q) * (0.92 + (i % 5) * 0.045),
    })
  }

  // The rail follows the ground.
  const posts = 9, rail = side * (HILL.rocks + 0.08), spot = (i: number) => { const x = -HALF + 0.12 + (i / (posts - 1)) * (HALF * 2 - 0.24); return { x, y: heightAt({ x, z: rail }) } }
  for (let i = 0; i < posts; i++) {
    const p = spot(i)
    metal.add(new CylinderGeometry(0.045, 0.055, 0.85, 8, 1, true).translate(0, 0.425, 0), COLOURS.brass, { at: { ...p, z: rail } })
    metal.add(new SphereGeometry(0.085, 8, 6), COLOURS.gold, { at: { x: p.x, y: p.y + 0.89, z: rail } })
    if (i === 0) continue
    const q = spot(i - 1), long = Math.hypot(p.x - q.x, p.y - q.y)
    for (const y of [0.42, 0.78]) metal.add(new CylinderGeometry(0.03, 0.03, long, 6, 1, true).rotateZ(Math.PI / 2), COLOURS.brass,
      { at: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 + y, z: rail, roll: Math.atan2(p.y - q.y, p.x - q.x) } })
  }

  // An arrow in the floor points towards the Kaaba, which lies on the -x side of both hills.
  const arrow = (grow: number) => {
    const s = new Shape(), w = 0.3 + grow, h = 0.85 + grow * 2.1
    s.moveTo(1.7 + grow, -w); s.lineTo(1.7 + grow, w); s.lineTo(-0.7, w); s.lineTo(-0.7, h); s.lineTo(-2.2 - grow * 1.7, 0); s.lineTo(-0.7, -h); s.lineTo(-0.7, -w)
    return new ShapeGeometry(s).rotateX(-Math.PI / 2)
  }
  const place = { x: -2.6, z: side * 36.4 }
  ground.add(arrow(0.1), COLOURS.gold, { at: { ...place, y: HILL.height + 0.018 } })
  ground.add(arrow(0), '#3c4a4f', { at: { ...place, y: HILL.height + 0.026 } })
}
