// The hair room beside Marwah: two chairs with mirrors, and a folding screen for the women's side.
import { CylinderGeometry, PlaneGeometry } from 'three'
import { COLOURS } from '../haram/parts.ts'
import { placed } from '../shared/kit.ts'
import { groundShade, lampPool } from '../shared/outdoors.ts'
import { addLantern } from '../shared/props.ts'
import { archPanel, block, roundedOutline, within } from '../shared/shapes.ts'
import type { Gallery } from './index.ts'
import { CHAIRS, HAIR, HALF, SCREEN } from './layout.ts'

const HIGH = 4.4, PLASTER = '#f0e2c8', LOWER = '#8fb3ab', WOOD = '#9a7148'

export function addHairRoom({ o: { things, metal, lamps, ground, shade, glow, hour }, walls }: Gallery): void {
  const { minX, maxX, minZ, maxZ } = HAIR, start = HALF + 0.36, midX = (start + maxX) / 2, midZ = (minZ + maxZ) / 2
  // Walls are drawn from inside only, so the camera can look in from behind them.
  for (const [x, z, turn, width] of [[maxX, midZ, -Math.PI / 2, maxZ - minZ], [midX, minZ, 0, maxX - start], [midX, maxZ, Math.PI, maxX - start]] as const) {
    const at = placed({ x, z, turn }), lay = (low: number, high: number, colour: string, out: number) =>
      walls.add(new PlaneGeometry(width, high - low, 6, 1).translate(0, (low + high) / 2, 0), colour, { at: within(at, { z: out }), tone: (p) => 0.86 + 0.14 * Math.min(1, p.y / 2.5) - 0.12 * Math.max(0, Math.abs(p.x) / (width / 2) - 0.7) })
    lay(0, HIGH, PLASTER, 0)
    lay(0, 1.15, LOWER, 0.01)
    walls.add(new PlaneGeometry(width, 0.14), '#6f5a3e', { at: within(at, { y: 0.07, z: 0.03 }) })
    for (const [y, high, colour] of [[1.15, 0.05, '#b8704a'], [1.2, 0.26, '#f3e3bd'], [1.46, 0.05, '#b8704a']] as const) walls.add(new PlaneGeometry(width, high), colour, { at: within(at, { y: y + high / 2, z: 0.03 }) })
    const count = Math.round(width / 0.34)
    for (let i = 0; i < count; i++) walls.add(new PlaneGeometry(0.17, 0.17).rotateZ(Math.PI / 4), i % 2 ? '#2f7f73' : '#b8704a', { at: within(at, { x: (i + 0.5) * (width / count) - width / 2, y: 1.33, z: 0.04 }) })
    // The top slopes away, so from behind it is as invisible as the wall.
    walls.add(new PlaneGeometry(width, 0.4).translate(0, 0.2, 0), COLOURS.marbleTrim, { at: within(at, { y: HIGH, tilt: -0.9 }) })
    walls.add(new PlaneGeometry(width, 0.12), WOOD, { at: within(at, { y: HIGH - 0.06, z: 0.03 }) })
  }

  for (const { x, z } of CHAIRS) {
    // Mirror: a pale plain panel with two streaks, in a brass frame. It shows no reflection.
    const wall = placed({ x: maxX, z, turn: -Math.PI / 2 }), frame = { half: 0.72, bottom: 1.05, spring: 2.1, rise: 0.75 }
    metal.add(archPanel({ ...frame, half: 0.8, bottom: 0.98, rise: 0.84 }, 6), COLOURS.brass, { at: within(wall, { z: 0.05 }) })
    walls.add(archPanel(frame, 6), '#c9dde2', { at: within(wall, { z: 0.065 }), tone: (p) => 0.86 + 0.09 * p.y })
    for (const [dx, w] of [[-0.2, 0.16], [0.08, 0.07]] as const) walls.add(new PlaneGeometry(w, 1.1), '#eef7f9', { at: within(wall, { x: dx, y: 1.75, z: 0.07, roll: -0.5 }) })
    // A shelf with a folded towel, a comb and small bottles.
    things.add(block(1.9, 0.08, 0.4), WOOD, { at: within(wall, { y: 0.84, z: 0.2 }) })
    for (const s of [-0.86, 0.86]) things.add(block(0.08, 0.84, 0.34), WOOD, { at: within(wall, { x: s, z: 0.19 }) })
    things.add(block(1.7, 0.2, 0.03), '#85603b', { at: within(wall, { y: 0.62, z: 0.34 }) })
    things.add(block(0.4, 0.07, 0.24), '#f7f5ee', { at: within(wall, { x: -0.6, y: 0.92, z: 0.2 }) })
    things.add(block(0.36, 0.06, 0.22), '#dbe8e4', { at: within(wall, { x: -0.6, y: 0.99, z: 0.2 }) })
    things.add(block(0.22, 0.015, 0.05), '#5b4634', { at: within(wall, { x: 0.02, y: 0.92, z: 0.26, turn: 0.4 }) })
    for (const [dx, h, colour] of [[0.45, 0.2, '#2f7f73'], [0.58, 0.15, '#b8704a'], [0.7, 0.24, '#efe3c6']] as const) metal.add(new CylinderGeometry(0.045, 0.05, h, 8).translate(0, h / 2, 0), colour, { at: within(wall, { x: dx, y: 0.92, z: 0.18 }) })

    // The chair looks at its mirror (+x).
    const seat = (dx: number, y: number, dz = 0) => ({ at: { x: x + dx, y, z: z + dz } })
    metal.add(new CylinderGeometry(0.36, 0.4, 0.07, 16).translate(0, 0.035, 0), '#a9b2bb', seat(0, 0))
    metal.add(new CylinderGeometry(0.075, 0.09, 0.42, 10), '#a9b2bb', seat(0, 0.25))
    things.add(block(0.62, 0.15, 0.6), '#a34a45', seat(0.02, 0.44))
    things.add(block(0.14, 0.72, 0.56), '#a34a45', { at: { x: x - 0.32, y: 0.54, z, roll: 0.14 } })
    things.add(block(0.13, 0.2, 0.34), '#8c3d3a', { at: { x: x - 0.44, y: 1.28, z, roll: 0.14 } })
    for (const s of [-1, 1]) {
      things.add(block(0.5, 0.07, 0.09), WOOD, seat(0.02, 0.76, s * 0.34))
      metal.add(block(0.05, 0.3, 0.05), '#a9b2bb', seat(0.2, 0.48, s * 0.34))
      metal.add(block(0.05, 0.3, 0.05), '#a9b2bb', seat(-0.18, 0.48, s * 0.34))
    }
    metal.add(block(0.2, 0.04, 0.4), '#a9b2bb', { at: { x: x + 0.44, y: 0.16, z, roll: 0.3 } })
    groundShade(shade, { x, z }, 0.36, 0.95, 0.45)
    addLantern(metal, lamps, 0.4, { frame: COLOURS.goldDeep, glass: '#ffffff' }, within(wall, { x: 1.25, y: 2.5, z: 0.24 }))
    metal.add(block(0.04, 0.04, 0.28), COLOURS.goldDeep, { at: within(wall, { x: 1.25, y: 2.84, z: 0.14 }) })
    if (hour.lamps > 0) lampPool(glow, { x: x - 0.5, z }, 3, 0.35 * hour.lamps)
  }

  // The screen: four leaves of cloth in wooden frames, set in a zigzag.
  const leaves = 4, wide = SCREEN.width / leaves
  for (let i = 0; i < leaves; i++) {
    const at = placed({ x: SCREEN.x - SCREEN.width / 2 + (i + 0.5) * wide, z: SCREEN.z, turn: i % 2 ? 0.34 : -0.34 }), long = wide / Math.cos(0.34)
    things.add(block(long - 0.08, 1.7, 0.03), i % 2 ? '#efe0c0' : '#f5ead2', { at: within(at, { y: 0.16 }) })
    for (const s of [-1, 1]) things.add(block(0.06, 1.98, 0.06), WOOD, { at: within(at, { x: s * (long / 2 - 0.03) }) })
    for (const y of [0.12, 1.86]) things.add(block(long, 0.07, 0.05), WOOD, { at: within(at, { y }) })
    for (const [y, r] of [[0.55, 0.15], [1.02, 0.22], [1.5, 0.15]] as const) things.add(new CylinderGeometry(r, r, 0.05, 4).rotateX(Math.PI / 2), r > 0.2 ? '#2f7f73' : '#b8704a', { at: within(at, { y }) })
  }
  shade.fade(roundedOutline(SCREEN.width / 2 - 0.1, 0.02, 0.01, 3, SCREEN), roundedOutline(SCREEN.width / 2, 0.1, 0.7, 3, SCREEN), 0.36)

  // A plain rug in front of the first chair.
  const rug = (w: number, d: number, y: number, colour: string) => ground.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), colour, { at: { x: 10, y, z: -33 } })
  rug(2.1, 3, 0.008, '#d9bd8e'); rug(1.94, 2.84, 0.013, '#2f6f68'); rug(1.5, 2.4, 0.018, '#d9bd8e'); rug(1.42, 2.32, 0.023, '#94494d')
  for (const dz of [-0.75, 0, 0.75]) { const at = { x: 10, z: -33 + dz, turn: Math.PI / 4 }; ground.add(new PlaneGeometry(0.42, 0.42).rotateX(-Math.PI / 2), '#e7cf9f', { at: { ...at, y: 0.028 } }); ground.add(new PlaneGeometry(0.22, 0.22).rotateX(-Math.PI / 2), '#2f6f68', { at: { ...at, y: 0.033 } }) }
  const edge = (x: number, z: number, x1: number, z1: number) => shade.fade([{ x, z }, { x: x1, z: z1 }], [{ x: x + (x === x1 ? -1.1 : 0), z: z + (z === z1 ? (z < midZ ? 1.1 : -1.1) : 0) }, { x: x1 + (x === x1 ? -1.1 : 0), z: z1 + (z === z1 ? (z < midZ ? 1.1 : -1.1) : 0) }], 0.34, undefined, false)
  edge(maxX, minZ, maxX, maxZ); edge(minX, minZ, maxX, minZ); edge(minX, maxZ, maxX, maxZ)
}
