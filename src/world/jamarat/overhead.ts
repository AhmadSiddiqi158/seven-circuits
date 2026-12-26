// Shade sails between tall masts, and the signs that name the three walls in order.
import { BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, MeshBasicMaterial, MeshLambertMaterial, SphereGeometry } from 'three'
import { Batch, glowInOwnColour, placed } from '../shared/kit.ts'
import { addPool, type Scenery } from '../shared/scenery.ts'
import { block, within } from '../shared/shapes.ts'
import { signSheet } from '../shared/textures.ts'
import { BASIN, PILLARS } from './map.ts'

export const MAST_X = 14.6
const STEEL = '#e9ecee', GREEN = '#1e5a4a', GOLD = '#d8ae3c'
/** From z to z, between the walls, so that each wall stands in the open. */
const SAILS = [[52, 38], [12.5, -0.5], [-18, -31], [-53, -67]] as const
const LOW = 10.6, HIGH = 13.4

export function addSails(scenery: Scenery): void {
  const { kit, hour, fine, things, lamps, metal } = scenery
  const cloth = new Batch(), nx = fine ? 14 : 8, nz = fine ? 8 : 5
  SAILS.forEach(([z0, z1], n) => {
    const flip = n % 2 === 0
    const point = (i: number, k: number): [number, number, number] => {
      const u = i / nx, v = k / nz, a = 4 * u * (1 - u), b = 4 * v * (1 - v)
      // Four corners, two high and two low. The edges curve inwards and the middle hangs a little.
      const corner = (cu: number, cv: number) => ((cu + cv + (flip ? 0 : 1)) % 2 ? HIGH : LOW)
      const y = (corner(0, 0) * (1 - u) + corner(1, 0) * u) * (1 - v) + (corner(0, 1) * (1 - u) + corner(1, 1) * u) * v
      const middle = (z0 + z1) / 2, z = z0 + (z1 - z0) * v
      return [(-MAST_X + 0.4 + (2 * MAST_X - 0.8) * u) * (1 - 0.07 * b), y - 0.35 * a * b, middle + (z - middle) * (1 - 0.17 * a)]
    }
    for (let i = 0; i < nx; i += 1) {
      const points: number[] = []
      for (let k = 0; k < nz; k++) {
        const a = point(i, k), b = point(i + 1, k), c = point(i + 1, k + 1), d = point(i, k + 1)
        points.push(...a, ...c, ...b, ...a, ...d, ...c)                // facing down
      }
      cloth.add(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3)), Math.floor(i / 2) % 2 ? '#f1ece2' : '#fbfaf6', {
        smooth: false, tone: (p) => 0.88 + 0.12 * ((p.y - LOW) / (HIGH - LOW)),
      })
    }
    // Masts, leaning a little outwards, with a cable to each corner.
    for (const [side, z] of [[-1, z0], [1, z0], [-1, z1], [1, z1]] as const) {
      const at = placed({ x: side * MAST_X, z })
      things.add(block(0.9, 0.5, 0.9), '#cfd4d6', { at })
      things.add(new CylinderGeometry(0.11, 0.19, 13.6, 8, 1, true).translate(0, 6.8, 0), STEEL, { at: within(at, { roll: side * -0.03 }) })
      things.add(new SphereGeometry(0.17, 8, 5), STEEL, { at: within(at, { x: side * 0.42, y: 13.6 }) })
      // A lamp on each mast, turned to the walkway.
      metal.add(block(1.1, 0.09, 0.1), '#aeb6ba', { at: within(at, { x: side * -0.5, y: 8.1 }) })
      metal.add(block(0.62, 0.14, 0.4), '#7f898e', { at: within(at, { x: side * -1.1, y: 8.05 }) })
      lamps.add(block(0.54, 0.05, 0.32), '#ffffff', { at: within(at, { x: side * -1.1, y: 8 }) })
      addPool(scenery, { x: side * 11.5, z }, 7.5, 0.26)
    }
  })
  // Only the lower side is drawn: seen from above, a sail never hides the pilgrim.
  kit.mesh(cloth, glowInOwnColour(new MeshLambertMaterial({
    vertexColors: true, emissive: hour.lamps ? '#ffdcae' : '#ffffff', emissiveIntensity: 0.66 - hour.lamps * 0.3,
  })), { name: 'sails' })
}

const SIGNS = [
  { ...PILLARS.small, text: 'Small', width: 4.6, y: 6.2, over: 11 },
  { ...PILLARS.middle, text: 'Middle', width: 5.6, y: 6.9, over: 8.2 },
  { ...PILLARS.aqabah, text: 'Largest', width: 7.4, y: 7.8, over: 1.1 },
] as const

/** One sign before each wall. They hang at different places across the way, so all three can be read from the start. */
export function addSigns({ kit, things }: Scenery): void {
  const sheet = signSheet(SIGNS.map(({ text }) => ({ text, ink: '#fbfaf4' })))
  kit.own(sheet.texture)
  const letters = new Batch(true)
  SIGNS.forEach(({ z, length, width, y, over }, i) => {
    const front = z + length / 2 + BASIN.end + 1.2, high = width * 0.36
    const at = placed({ x: over, y, z: front })
    things.add(block(width, high, 0.16), GOLD, { at })
    things.add(block(width - 0.16, high - 0.16, 0.2), GREEN, { at: within(at, { y: 0.08 }) })
    // As many bars as its place in the order, so the signs need no reading.
    const count = i + 1, bar = high * 0.13, gap = high * 0.27
    for (const side of [1, -1]) {
      for (let b = 0; b < count; b++) {
        things.add(block(bar, high * 0.56, 0.05), '#f3c64e', { at: within(at, { x: side * (-width / 2 + high * 0.34 + b * gap), y: high * 0.22, z: side * 0.115 }) })
      }
      const left = high * 0.34 + (count - 1) * gap + bar
      letters.add(sheet.plane(i, (width - left) * 0.98), '#ffffff', { at: within(at, { x: side * (left / 2), y: high / 2, z: side * 0.125, turn: side > 0 ? 0 : Math.PI }) })
    }
    // The frame that carries it stands on both sides, outside the low walls.
    for (const side of [-1, 1]) {
      const post = placed({ x: side * (MAST_X - 0.4), z: front })
      things.add(block(0.8, 0.45, 0.8), '#cfd4d6', { at: post })
      things.add(block(0.26, y + high + 0.5, 0.26), STEEL, { at: post })
    }
    things.add(block(MAST_X * 2 - 0.8, 0.2, 0.2), STEEL, { at: { y: y + high + 0.28, z: front } })
    for (const side of [-1, 1]) things.add(block(0.08, 0.32, 0.08), STEEL, { at: within(at, { x: side * width * 0.36, y: high }) })
  })
  kit.mesh(letters, new MeshBasicMaterial({ map: sheet.texture, vertexColors: true, transparent: true, alphaTest: 0.05, side: DoubleSide }), { name: 'signs', order: 3 })
}
