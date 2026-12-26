// The washing place, the changing room and the line across the road.
import { CylinderGeometry, ExtrudeGeometry, PlaneGeometry, Shape, SphereGeometry } from 'three'
import { COLOURS } from '../haram/parts.ts'
import { roofSheet } from '../shared/camp.ts'
import { placed, type Batch } from '../shared/kit.ts'
import { groundShade, lampPool, type Outdoors } from '../shared/outdoors.ts'
import { addLantern } from '../shared/props.ts'
import { addDome, addMerlons, addVoussoirs, archPanel, archWall, block, roundedOutline, within, type Opening } from '../shared/shapes.ts'
import type { Signs } from './index.ts'
import { HUT, JAR, LINE, POLES, WASH } from './map.ts'

const WOOD = '#a37c52', MUD = '#e0c49a', TRIM = '#efe0c3', CLAY = '#b8704a', TEAL = '#2f7f73', DARK = '#5b4634'
export const SHADE = { x: WASH.x, z: WASH.z, y: 3.45, halfX: 1.75, halfZ: 3.05 }

/** Striped cloth over the trough. */
export const shadeCloth = (cloth: Batch): void =>
  roofSheet(cloth, ['#f3e7cd', '#c4694a'], 9, placed({ x: SHADE.x, y: 0.55, z: SHADE.z, turn: Math.PI / 2, scale: [0.9, 1, 0.73] }))

export function addWashingPlace({ things, metal, lamps, shade, glow, hour, fine }: Outdoors, signs: Signs): void {
  const { x, z, width, depth } = WASH
  const put = (dx: number, y: number, dz: number) => ({ at: { x: x + dx, y, z: z + dz } })
  // A stone trough with a tiled back wall that carries the taps.
  things.add(block(width, 0.12, depth), COLOURS.marbleDeep, put(0, 0, 0))
  things.add(block(width - 0.08, 0.42, depth - 0.08), TRIM, put(0, 0.12, 0))
  things.add(block(0.14, 0.24, depth), TRIM, put(width / 2 - 0.07, 0.54, 0))
  for (const side of [-1, 1]) things.add(block(width, 0.24, 0.14), TRIM, put(0, 0.54, side * (depth / 2 - 0.07)))
  metal.add(new PlaneGeometry(width - 0.3, depth - 0.2).rotateX(-Math.PI / 2), '#58aebb', put(0.02, 0.68, 0))
  things.add(block(0.26, 1.5, depth), '#e9dcc1', put(-width / 2 + 0.13, 0, 0))
  things.add(block(0.34, 0.1, depth + 0.06), COLOURS.marbleDeep, put(-width / 2 + 0.15, 1.5, 0))
  const face = -width / 2 + 0.265, tiles = 20
  for (let i = 0; i < tiles; i++) {
    const dz = (i + 0.5) * (depth / tiles) - depth / 2
    things.add(new PlaneGeometry(0.17, 0.17).rotateY(Math.PI / 2), i % 2 ? TEAL : '#f7f2e6', put(face, 1.36, dz))
    things.add(new PlaneGeometry(0.17, 0.17).rotateY(Math.PI / 2), i % 2 ? '#f7f2e6' : '#8ec0b7', put(face, 0.9, dz))
  }
  for (const dz of [-1.5, -0.75, 0, 0.75, 1.5]) {
    metal.add(new CylinderGeometry(0.035, 0.035, 0.26, 8).rotateZ(Math.PI / 2), '#c7ccd0', put(face + 0.12, 1.14, dz))
    metal.add(new CylinderGeometry(0.03, 0.026, 0.13, 8), '#c7ccd0', put(face + 0.24, 1.08, dz))
    metal.add(block(0.05, 0.03, 0.15), '#c49b4a', put(face + 0.1, 1.19, dz))
    // A thin stream of water that never splashes the path.
    metal.add(new CylinderGeometry(0.011, 0.011, 0.34, 5, 1, true), '#bfe4ea', put(face + 0.24, 0.85, dz))
  }
  shade.fade(roundedOutline(width / 2, depth / 2, 0.02, 3, WASH), roundedOutline(width / 2, depth / 2, 0.9, 3, WASH), 0.42)

  for (const p of POLES) {
    things.add(new CylinderGeometry(0.07, 0.085, 3.5, 8).translate(0, 1.75, 0), WOOD, { at: { ...p } })
    things.add(new CylinderGeometry(0.15, 0.17, 0.14, 8).translate(0, 0.07, 0), COLOURS.marbleDeep, { at: { ...p } })
    groundShade(shade, p, 0.12, 0.5, 0.35)
  }
  for (const px of [POLES[0]!.x, POLES[2]!.x]) things.add(block(0.11, 0.11, 5.9), WOOD, { at: { x: px, y: 3.2, z } })
  signs.batch.add(signs.sheet.plane(2, 2.5), '#ffffff', { at: { x: SHADE.x + SHADE.halfX + 0.12, y: 3.1, z, turn: Math.PI / 2 } })
  for (const p of POLES.slice(2)) addLantern(metal, lamps, 0.34, { frame: COLOURS.goldDeep, glass: '#ffffff' }, placed({ x: p.x + 0.02, y: 2.72, z: p.z + (p.z < z ? 0.32 : -0.32) }))
  if (hour.lamps > 0) lampPool(glow, { x: -10, z }, 5.5, 0.35 * hour.lamps)

  // A clay jar of drinking water on a wooden stand.
  const sides = fine ? 12 : 8, jar = [[0.1, 0.13], [0.2, 0.27], [0.36, 0.33], [0.55, 0.27], [0.68, 0.14], [0.78, 0.17]] as const
  things.add(new CylinderGeometry(0.34, 0.38, 0.26, 8).translate(0, 0.13, 0), WOOD, { at: { x: JAR.x, z: JAR.z } })
  jar.slice(0, -1).forEach(([y, r], i) => {
    const [y1, r1] = jar[i + 1]!
    things.add(new CylinderGeometry(r1, r, y1 - y, sides, 1, true).translate(0, (y + y1) / 2 + 0.16, 0), i === 2 ? '#c98459' : CLAY, { at: { x: JAR.x, z: JAR.z }, smooth: true })
  })
  things.add(new CylinderGeometry(0.2, 0.2, 0.04, 10).translate(0, 0.96, 0), WOOD, { at: { x: JAR.x, z: JAR.z } })
  groundShade(shade, JAR, 0.32, 0.8, 0.45)
}

/** A small hut of pale plaster. A curtain closes the door. */
export function addChangingRoom({ things, metal, lamps, shade, glow, hour, fine }: Outdoors, signs: Signs): void {
  const half = HUT.size / 2, high = 3.3, front = placed({ x: HUT.x - half, z: HUT.z, turn: -Math.PI / 2 })
  const door: Opening = { half: 0.8, spring: 1.45, rise: 0.75 }, segments = fine ? 8 : 5
  const foot = (p: { y: number }) => 0.84 + 0.16 * Math.min(1, p.y / 1.4)
  things.add(archWall(HUT.size, 0, high, 0.4, [door], segments), MUD, { at: front, tone: foot })
  things.add(block(HUT.size - 0.4, high, HUT.size), MUD, { at: { x: HUT.x + 0.2, z: HUT.z }, tone: foot, skip: (n) => n.x < -0.9 })
  addVoussoirs(things, door, segments, 0.3, 0.06, [TRIM, COLOURS.warm], front)
  for (const side of [-1, 1]) things.add(block(0.3, door.spring, 0.06), TRIM, { at: within(front, { x: side * (door.half + 0.15), z: 0.03 }) })

  // The curtain hangs in folds, with a woven border.
  const folds = 16, width = door.half * 2, line = new Shape()
  line.moveTo(-width / 2, -0.03)
  for (let i = 0; i <= folds; i++) line.lineTo(-width / 2 + (i / folds) * width, i % 2 ? 0.1 : 0.03)
  line.lineTo(width / 2, -0.03)
  const hang = (low: number, top: number, colour: string, out: number) =>
    things.add(new ExtrudeGeometry(line, { depth: top - low, bevelEnabled: false }).rotateX(-Math.PI / 2).scale(1, 1, -1), colour,
      { at: within(front, { y: low, z: -0.22 + out }), skip: (n) => Math.abs(n.y) > 0.8 })
  hangPanel(things, front, door, segments)
  hang(0.06, door.spring, TEAL, 0)
  hang(0.22, 0.34, '#f0dfb8', 0.012)
  hang(0.4, 0.45, CLAY, 0.012)
  metal.add(new CylinderGeometry(0.025, 0.025, width, 6).rotateZ(Math.PI / 2), COLOURS.brass, { at: within(front, { y: door.spring, z: -0.14 }) })

  // Small windows high in the other walls, a band of diamonds and a flat roof with a little dome.
  const pane = hour.lamps > 0 ? '#f0b565' : '#6d6455'
  const window: Opening = { half: 0.3, bottom: 1.75, spring: 2.15, rise: 0.32 }
  for (const [dx, dz, turn] of [[0, half, 0], [0, -half, Math.PI], [half, 0, Math.PI / 2]] as const) {
    const wall = placed({ x: HUT.x + dx, z: HUT.z + dz, turn })
    for (const x of [-1.1, 1.1]) {
      (hour.lamps > 0 ? lamps : things).add(archPanel({ ...window, x }, 4), pane, { at: within(wall, { z: 0.012 }) })
      addVoussoirs(things, { ...window, x }, 4, 0.12, 0.05, [TRIM, COLOURS.warm], wall)
      things.add(block(0.84, 0.1, 0.12), TRIM, { at: within(wall, { x, y: 1.66, z: 0.04 }) })
    }
  }
  for (const [dx, dz, turn] of [[0, half, 0], [0, -half, Math.PI], [half, 0, Math.PI / 2], [-half, 0, -Math.PI / 2]] as const) {
    const wall = placed({ x: HUT.x + dx, z: HUT.z + dz, turn })
    things.add(block(HUT.size + 0.24, 0.16, 0.2), TRIM, { at: within(wall, { y: high - 0.12, z: 0.02 }) })
    things.add(block(HUT.size, 0.3, 0.1), CLAY, { at: within(wall, { z: 0.02 }) })
    addMerlons(things, HUT.size, 8, 0.36, 0.22, MUD, within(wall, { y: high + 0.04, z: -0.12 }))
  }
  things.add(new PlaneGeometry(HUT.size, HUT.size).rotateX(-Math.PI / 2), '#cdb48d', { at: { x: HUT.x, y: high + 0.03, z: HUT.z } })
  addDome(things, 1.25, { drum: TRIM, dome: '#e9dcc2', tip: COLOURS.gold }, fine ? 16 : 10, placed({ x: HUT.x + 0.3, y: high, z: HUT.z }))

  signs.batch.add(signs.sheet.plane(1, 2.6), '#ffffff', { at: within(front, { y: 2.79, z: 0.075 }) })
  things.add(block(2.7, 0.72, 0.06), DARK, { at: within(front, { y: 2.43, z: 0.03 }) })
  for (const side of [-1, 1]) {
    addLantern(metal, lamps, 0.36, { frame: COLOURS.goldDeep, glass: '#ffffff' }, within(front, { x: side * 1.62, y: 1.95, z: 0.2 }))
    metal.add(block(0.04, 0.04, 0.24), COLOURS.goldDeep, { at: within(front, { x: side * 1.62, y: 2.24, z: 0.12 }) })
  }
  shade.fade(roundedOutline(half, half, 0.02, 3, HUT), roundedOutline(half, half, 1.4, 3, HUT), 0.46)
  if (hour.lamps > 0) lampPool(glow, { x: HUT.x - half - 1, z: HUT.z }, 5, 0.4 * hour.lamps)
}

/** Dark cloth above the rail, so nobody sees in. */
function hangPanel(things: Batch, front: ReturnType<typeof placed>, door: Opening, segments: number): void {
  things.add(archPanel(door, segments), '#3d5f58', { at: within(front, { z: -0.3 }) })
}

/** Two posts with a sign, and a line on the ground that goes on over the sand. */
export function addLine({ things, metal, ground, shade }: Outdoors, signs: Signs): void {
  const { z, post } = LINE
  for (const side of [-1, 1]) {
    const spot = placed({ x: side * post, z })
    things.add(block(0.6, 0.3, 0.6), COLOURS.marbleDeep, { at: spot })
    things.add(block(0.4, 4.1, 0.4), '#f0e4cb', { at: within(spot, { y: 0.3 }) })
    // The woven band of the game, wound round the post.
    for (const [y, high, colour] of [[0.7, 0.08, CLAY], [0.82, 0.22, TEAL], [1.08, 0.08, CLAY], [2.9, 0.08, CLAY], [3.02, 0.22, TEAL], [3.28, 0.08, CLAY]] as const) {
      things.add(block(0.43, high, 0.43), colour, { at: within(spot, { y }) })
    }
    for (const y of [0.93, 3.13]) for (let i = 0; i < 4; i++) {
      things.add(new CylinderGeometry(0.08, 0.08, 0.02, 4).rotateX(Math.PI / 2).translate(0, 0, 0.222), '#f3dca4', { at: within(spot, { y, turn: (i * Math.PI) / 2 }) })
    }
    things.add(block(0.56, 0.14, 0.56), COLOURS.marbleDeep, { at: within(spot, { y: 4.4 }) })
    metal.add(new SphereGeometry(0.17, 10, 8), COLOURS.gold, { at: within(spot, { y: 4.66 }) })
    groundShade(shade, { x: side * post, z }, 0.35, 1, 0.42)
  }
  things.add(block(post * 2 - 0.4, 0.16, 0.18), WOOD, { at: { y: 4.72, z } })
  things.add(block(post * 2 - 0.4, 0.1, 0.14), WOOD, { at: { y: 3.52, z } })
  // Only towards the pilgrims who arrive: from beyond the line it would hide them.
  things.add(new PlaneGeometry(4.5, 1.2), DARK, { at: { y: 4.18, z: z + 0.04 } })
  signs.batch.add(signs.sheet.plane(0, 4.36), '#ffffff', { at: { y: 4.18, z: z + 0.06 } })

  const flat = (w: number, d: number, x: number, y: number, colour: string, dz = 0) => ground.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), colour, { at: { x, y, z: z + dz } })
  flat(5.9, 0.9, 0, 0.016, '#f6f1e4')
  flat(5.9, 0.5, 0, 0.022, '#1e6b52')
  for (let i = 0; i < 9; i++) ground.add(new PlaneGeometry(0.26, 0.26).rotateX(-Math.PI / 2).rotateY(Math.PI / 4), '#f3dca4', { at: { x: (i - 4) * 0.65, y: 0.028, z } })
  for (const side of [-1, 1]) for (let i = 0; i < 16; i++) flat(0.82, 0.42, side * (4.6 + i * 1), 0.012, i % 2 ? '#f6f1e4' : '#e6dcc6')
}
