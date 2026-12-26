// What stands in the room: the washbasin, the wardrobe with the ihram clothes, two beds, the carpet and the lamps.
import { CylinderGeometry, PlaneGeometry, Shape, ShapeGeometry, SphereGeometry, type ColorRepresentation, type Matrix4 } from 'three'
import { COLOURS } from '../haram/parts.ts'
import { placed } from '../shared/kit.ts'
import { groundShade, lampPool, type Outdoors } from '../shared/outdoors.ts'
import { addLantern } from '../shared/props.ts'
import { archCurve, archPanel, block, roundedOutline, within } from '../shared/shapes.ts'
import type { Room } from './index.ts'
import { BASIN, BED, BEDS, PLANTS, ROOM, WARDROBE } from './map.ts'

const WOOD = '#9a7148', LIGHT = '#b58a5c', DARK = '#7a5636', TEAL = '#2f7f73', CLAY = '#b8704a', WHITE = '#fbfaf5', STEEL = '#c7ccd0'

const footShade = ({ shade }: Outdoors, at: { x: number; z: number }, halfX: number, halfZ: number): void => {
  shade.fade(roundedOutline(halfX - 0.15, halfZ - 0.15, 0.02, 3, at), roundedOutline(halfX - 0.15, halfZ - 0.15, 0.85, 3, at), 0.4)
}
/** Folded cloth: soft layers, one on the other. */
const folded = ({ things }: Outdoors, at: Matrix4, width: number, depth: number, colours: ColorRepresentation[]): void => {
  colours.forEach((colour, i) => things.add(block(width - (i % 2) * 0.03, 0.075, depth - (i % 2) * 0.02), colour, { at: within(at, { y: i * 0.08 }) }))
}

export function addBasin(r: Room): void {
  const { o: { things, metal } } = r, { x, z, width, depth } = BASIN
  // Its front looks along +x. Local x runs along the wall, and local z out into the room.
  const at = placed({ x: x - width / 2, z, turn: Math.PI / 2 }), top = 0.86
  things.add(block(depth - 0.08, 0.1, width - 0.12), DARK, { at: within(at, { z: width / 2 - 0.04 }) })
  things.add(block(depth, top - 0.18, width - 0.04), '#e9dcc4', { at: within(at, { y: 0.1, z: width / 2 - 0.02 }) })
  things.add(block(depth, 0.08, width), COLOURS.marble, { at: within(at, { y: top - 0.08, z: width / 2 }) })
  for (const dx of [-1, 0, 1]) {
    things.add(block(0.86, 0.5, 0.03), TEAL, { at: within(at, { x: dx * 0.96, y: 0.2, z: width - 0.03 }) })
    things.add(block(0.68, 0.34, 0.03), '#3f9385', { at: within(at, { x: dx * 0.96, y: 0.28, z: width - 0.02 }) })
    metal.add(new SphereGeometry(0.035, 8, 6), COLOURS.brass, { at: within(at, { x: dx * 0.96, y: 0.64, z: width + 0.01 }) })
  }
  // A round bowl let into the top, a tall tap, and water.
  const bowl = within(at, { z: 1.22, y: top })
  things.add(new CylinderGeometry(0.5, 0.42, 0.16, 24, 1, true).translate(0, 0.08, 0), WHITE, { at: bowl, smooth: true })
  things.add(new CylinderGeometry(0.44, 0.5, 0.012, 24, 1, true).translate(0, 0.166, 0), WHITE, { at: bowl })
  metal.add(new CylinderGeometry(0.45, 0.45, 0.01, 24).translate(0, 0.115, 0), '#8fd0da', { at: bowl })
  metal.add(new CylinderGeometry(0.04, 0.05, 0.5, 10).translate(0, 0.25, 0), STEEL, { at: within(at, { y: top, z: 0.52 }) })
  metal.add(new CylinderGeometry(0.035, 0.035, 0.46, 8).rotateX(Math.PI / 2), STEEL, { at: within(at, { y: top + 0.49, z: 0.72 }) })
  metal.add(new CylinderGeometry(0.03, 0.03, 0.1, 8), STEEL, { at: within(at, { y: top + 0.45, z: 0.94 }) })
  metal.add(new CylinderGeometry(0.012, 0.012, 0.3, 6), '#bfe4ea', { at: within(at, { y: top + 0.27, z: 0.94 }) })
  for (const s of [-1, 1]) metal.add(block(0.12, 0.05, 0.05), COLOURS.brass, { at: within(at, { x: s * 0.13, y: top + 0.12, z: 0.52 }) })
  // Towels, soap and a jug.
  folded(r.o, within(at, { x: -1.02, y: top, z: 1.1 }), 0.6, 0.5, [WHITE, '#dcebe6', WHITE, '#e8c9a8'])
  things.add(block(0.24, 0.04, 0.17), LIGHT, { at: within(at, { x: 0.82, y: top, z: 1.42 }) })
  things.add(block(0.17, 0.06, 0.11), '#f4e3b8', { at: within(at, { x: 0.82, y: top + 0.04, z: 1.42 }) })
  things.add(new CylinderGeometry(0.1, 0.15, 0.34, 12).translate(0, 0.17, 0), CLAY, { at: within(at, { x: 1.1, y: top, z: 0.95 }), smooth: true })
  things.add(new CylinderGeometry(0.12, 0.07, 0.12, 12, 1, true).translate(0, 0.4, 0), CLAY, { at: within(at, { x: 1.1, y: top, z: 0.95 }), smooth: true })
  // The mirror is a pale panel without a reflection. Tiles behind the basin keep the wall dry.
  for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) r.left.walls.add(new PlaneGeometry(0.235, 0.235), (i + j) % 2 ? '#8ec0b7' : '#f7f2e6', { at: within(at, { x: (i - 5.5) * 0.25, y: top + 0.13 + j * 0.25, z: 0.045 }) })
  r.left.walls.add(archPanel({ half: 0.72, bottom: 1.42, spring: 2.05, rise: 0.66 }, 8), COLOURS.goldDeep, { at: within(at, { z: 0.05 }) })
  r.left.walls.add(archPanel({ half: 0.65, bottom: 1.49, spring: 2.05, rise: 0.58 }, 8), '#cfe2e6', { at: within(at, { z: 0.06 }), tone: (p) => 0.8 + 0.09 * p.y })
  for (const [dx, w] of [[-0.18, 0.14], [0.08, 0.06]] as const) r.left.walls.add(new PlaneGeometry(w, 0.72), '#eff8f9', { at: within(at, { x: dx, y: 1.98, z: 0.066, roll: -0.5 }) })
  footShade(r.o, BASIN, width / 2, depth / 2)
}

export function addWardrobe(r: Room): void {
  const { things, metal } = r.right, { x, z, width, depth } = WARDROBE
  const at = placed({ x: x + width / 2, z, turn: -Math.PI / 2 }), high = 2.3, thick = 0.07, deep = width - 0.06
  // An open cupboard: the clothes for ihram are ready on the shelves.
  const part = (w: number, h: number, d: number, px: number, y: number, pz: number, colour: string, tone = 1) => things.add(block(w, h, d), colour, { at: within(at, { x: px, y, z: pz }), tone: () => tone })
  part(depth, 0.14, width - 0.1, 0, 0, width / 2 - 0.05, DARK)
  part(depth, thick, deep, 0, high - thick, deep / 2, LIGHT)
  part(depth + 0.1, 0.09, width, 0, high, width / 2, WOOD)
  for (const s of [-1, 1]) part(thick, high - 0.14, deep, s * (depth / 2 - thick / 2), 0.14, deep / 2, LIGHT)
  part(thick, high - 0.2, deep - 0.1, 0.2, 0.14, deep / 2, LIGHT, 0.92)
  things.add(new PlaneGeometry(depth - 0.1, high - 0.2), DARK, { at: within(at, { y: high / 2 + 0.05, z: 0.9 }), tone: () => 0.8 })
  // Shelves on one side.
  const cell = { x: -0.63, w: 1.55 }
  for (const y of [0.14, 0.72, 1.3, 1.82]) part(cell.w, 0.05, deep - 0.08, cell.x, y, deep / 2, LIGHT, 0.96)
  folded(r.right, within(at, { x: -1.0, y: 1.35, z: 1.5 }), 0.6, 0.62, [WHITE, '#f1efe8', WHITE, '#f1efe8'])
  folded(r.right, within(at, { x: -0.28, y: 1.35, z: 1.5 }), 0.6, 0.62, [WHITE, '#f1efe8', WHITE])
  folded(r.right, within(at, { x: -1.0, y: 0.77, z: 1.5 }), 0.6, 0.6, ['#cfe0dc', '#a9c9c2', '#cfe0dc'])
  folded(r.right, within(at, { x: -0.28, y: 0.77, z: 1.5 }), 0.6, 0.6, ['#e3b98f', '#c98a62', '#e3b98f', '#efe0c0'])
  // Two pairs of plain sandals below.
  for (const px of [-1.12, -0.88, -0.42, -0.18]) {
    things.add(block(0.14, 0.04, 0.36), '#8a6a48', { at: within(at, { x: px, y: 0.19, z: 1.56 }) })
    things.add(block(0.15, 0.035, 0.07), '#4f3b29', { at: within(at, { x: px, y: 0.235, z: 1.62 }) })
  }
  // Clothes on hangers on the other side.
  metal.add(new CylinderGeometry(0.02, 0.02, 1.2, 6).rotateZ(Math.PI / 2), STEEL, { at: within(at, { x: 0.83, y: 2.02, z: 1.35 }) })
  ;[['#3b6ea5', 1.25], ['#7d4f58', 1.4], ['#efe6d2', 1.3], ['#4f8a7f', 1.45]].forEach(([colour, long], i) => {
    const px = 0.42 + i * 0.27, l = long as number, robe = new Shape()
    robe.moveTo(-0.3, 0); robe.lineTo(0.3, 0); robe.lineTo(0.24, l - 0.14); robe.lineTo(0.07, l); robe.lineTo(-0.07, l); robe.lineTo(-0.24, l - 0.14); robe.closePath()
    things.add(block(0.15, l - 0.1, 0.56), colour as string, { at: within(at, { x: px, y: 1.9 - l, z: 1.35 }), tone: (p) => 0.84 + 0.12 * p.y })
    things.add(new CylinderGeometry(0.04, 0.29, 0.14, 4).rotateY(Math.PI / 4).scale(0.36, 1, 1), colour as string, { at: within(at, { x: px, y: 1.87, z: 1.35 }) })
    metal.add(new CylinderGeometry(0.012, 0.012, 0.12, 5), STEEL, { at: within(at, { x: px, y: 1.97, z: 1.35 }) })
  })
  // Its two doors are folded back against the sides.
  for (const s of [-1, 1]) {
    part(0.04, high - 0.24, 0.5, s * (depth / 2 - 0.02), 0.16, width - 0.27, WOOD)
    metal.add(new SphereGeometry(0.035, 8, 6), COLOURS.brass, { at: within(at, { x: s * (depth / 2 - 0.07), y: 1.15, z: width - 0.1 }) })
  }
  footShade(r.right, WARDROBE, width / 2, depth / 2)
}

export function addBeds(r: Room): void {
  const { o: { things, ground, glow, hour } } = r
  BEDS.forEach(({ x, z }, i) => {
    const side = Math.sign(x), at = placed({ x, z, turn: side < 0 ? 0 : Math.PI }), w = BED.width, d = BED.depth     // the pillow is at local -x, by the wall
    const cover = i ? '#4f8a7f' : '#b9614a', band = i ? '#f0dfb8' : '#f3e2bd'
    things.add(block(w, 0.2, d), WOOD, { at: within(at, { y: 0.14 }) })
    for (const px of [-1, 1]) for (const pz of [-1, 1]) things.add(block(0.12, 0.2, 0.12), DARK, { at: within(at, { x: px * (w / 2 - 0.08), z: pz * (d / 2 - 0.08) }) })
    things.add(block(0.1, 1.0, d), WOOD, { at: within(at, { x: -w / 2 + 0.05, y: 0.1 }) })
    things.add(block(0.12, 0.08, d + 0.04), DARK, { at: within(at, { x: -w / 2 + 0.06, y: 1.1 }) })
    things.add(block(w - 0.16, 0.22, d - 0.08), WHITE, { at: within(at, { x: 0.04, y: 0.32 }) })
    things.add(block(w * 0.62, 0.05, d - 0.02), cover, { at: within(at, { x: w * 0.17, y: 0.52 }) })
    for (const s of [-1, 1]) things.add(block(w * 0.62, 0.26, 0.03), cover, { at: within(at, { x: w * 0.17, y: 0.3, z: s * (d / 2 - 0.02) }), tone: () => 0.9 })
    things.add(block(0.03, 0.26, d - 0.02), cover, { at: within(at, { x: w * 0.48, y: 0.3 }), tone: () => 0.9 })
    // The same woven band runs across the cover.
    for (const [px, bw, colour] of [[-0.12, 0.3, WHITE], [0.42, 0.07, band], [0.56, 0.16, '#5b4634'], [0.7, 0.07, band]] as const) things.add(block(bw, 0.012, d - 0.01), colour, { at: within(at, { x: px, y: 0.57 }) })
    for (let k = 0; k < 9; k++) things.add(new PlaneGeometry(0.1, 0.1).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2), band, { at: within(at, { x: 0.56, y: 0.588, z: (k - 4) * 0.19 }) })
    things.add(new SphereGeometry(1, 12, 8).scale(0.27, 0.12, 0.6).translate(-w / 2 + 0.44, 0.63, 0), '#f3efe4', { at, smooth: true })
    footShade(r.o, { x, z }, w / 2, d / 2)
    // A lantern on the wall by the bed.
    const near = side < 0 ? r.left : r.right, wall = placed({ x: side * ROOM.halfX, z: 0.75, turn: (-side * Math.PI) / 2 })
    addLantern(near.metal, near.lamps, 0.36, { frame: COLOURS.goldDeep, glass: '#ffffff' }, within(wall, { y: 1.95, z: 0.24 }))
    near.metal.add(block(0.04, 0.04, 0.28), COLOURS.goldDeep, { at: within(wall, { y: 2.26, z: 0.14 }) })
    if (hour.lamps > 0) lampPool(glow, { x: side * 5.6, z: 1.2 }, 3.2, 0.2 * hour.lamps)
  })
  // A round mat between the beds.
  ;[[1.35, '#d9bd8e'], [1.24, CLAY], [1.0, '#f0dfb8'], [0.9, TEAL], [0.5, '#f0dfb8'], [0.42, CLAY]].forEach(([radius, colour], i) =>
    ground.add(new CylinderGeometry(radius as number, radius as number, 0.001, 36), colour as string, { at: { x: 0, y: 0.008 + i * 0.005, z: 3.6 } }))
}

/** One large prayer carpet with a plain arch, pointing the way people face to pray. */
export function addPrayerCarpet({ o: { ground, shade } }: Room): void {
  const lay = (w: number, d: number, y: number, colour: string, dz = 0) => ground.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), colour, { at: { y, z: -1 + dz } })
  lay(2.1, 3.1, 0.01, '#e9d6ab')
  lay(1.98, 2.98, 0.015, '#2f6f68')
  lay(1.66, 2.66, 0.02, '#e9d6ab')
  lay(1.58, 2.58, 0.025, '#94494d')
  const arch = (grow: number) => {
    const s = new Shape(), half = 0.56 + grow, o = { half, spring: 0.42, rise: 0.62 + grow }
    s.moveTo(-half, -1.1 - grow)
    for (const p of archCurve(o, 8)) s.lineTo(p.x, p.y)
    s.lineTo(half, -1.1 - grow)
    s.closePath()
    return new ShapeGeometry(s).rotateX(-Math.PI / 2)
  }
  ground.add(arch(0.06), '#e9d6ab', { at: { y: 0.03, z: -1 } })
  ground.add(arch(0), '#a8565a', { at: { y: 0.035, z: -1 } })
  for (const [size, colour, y] of [[0.42, '#e9d6ab', 0.04], [0.26, '#2f6f68', 0.045]] as const) ground.add(new PlaneGeometry(size, size).rotateX(-Math.PI / 2), colour, { at: { y, z: -1.12, turn: Math.PI / 4 } })
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) ground.add(new PlaneGeometry(0.1, 0.1).rotateX(-Math.PI / 2), i % 2 ? '#e9d6ab' : '#d39a5f', { at: { x: s * 0.91, y: 0.03, z: -1 + (i - 5.5) * 0.235, turn: Math.PI / 4 } })
  // Fringes at both ends.
  for (let i = 0; i < 26; i++) for (const s of [-1, 1]) ground.add(new PlaneGeometry(0.03, 0.12).rotateX(-Math.PI / 2), '#f3e6c6', { at: { x: (i - 12.5) * 0.08, y: 0.012, z: -1 + s * 1.61 } })
  shade.fade(roundedOutline(1, 1.5, 0.02, 3, { x: 0, z: -1 }), roundedOutline(1, 1.5, 0.3, 3, { x: 0, z: -1 }), 0.22)
}

/** Lanterns by the door and two plants under the windows. */
export function addLamps(r: Room): void {
  const { back: { metal, lamps }, o: { things, shade, glow, hour, fine } } = r
  for (const s of [-1, 1]) {
    const at = placed({ x: s * 1.75, y: 2.15, z: -ROOM.halfZ + 0.24 })
    addLantern(metal, lamps, 0.4, { frame: COLOURS.goldDeep, glass: '#ffffff' }, at)
    metal.add(block(0.04, 0.04, 0.28), COLOURS.goldDeep, { at: within(at, { y: 0.34, z: -0.1 }) })
  }
  if (hour.lamps > 0) { lampPool(glow, { x: 0, z: -4.6 }, 4, 0.24 * hour.lamps); lampPool(glow, { x: 0, z: 0.5 }, 6, 0.12 * hour.lamps) }
  for (const { x, z } of PLANTS) {
    things.add(new CylinderGeometry(0.34, 0.24, 0.5, fine ? 14 : 8).translate(0, 0.25, 0), CLAY, { at: { x, z }, smooth: true })
    things.add(new CylinderGeometry(0.38, 0.36, 0.1, fine ? 14 : 8).translate(0, 0.52, 0), '#c98459', { at: { x, z } })
    things.add(new CylinderGeometry(0.32, 0.32, 0.02, 10).translate(0, 0.55, 0), '#5b4634', { at: { x, z } })
    for (let i = 0; i < 13; i++) {
      const leaf = new SphereGeometry(1, 5, 4).scale(0.085, 0.42, 0.03).translate(0, 0.4, 0)
      things.add(leaf, i % 2 ? '#4f8a52' : '#6aa05f', { at: { x, y: 0.52, z, turn: i * 2.4, tilt: 0.12 + (i / 13) * 0.75, scale: 0.75 + (i % 3) * 0.12 } })
    }
    groundShade(shade, { x, z }, 0.24, 0.75, 0.42)
  }
}
