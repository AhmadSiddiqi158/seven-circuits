// The long walls with their arches, the two portals at the ends, the beams and what is seen outside.
import { CylinderGeometry, MeshBasicMaterial, PlaneGeometry, type Matrix4 } from 'three'
import { COLOURS, buildingStone } from '../haram/parts.ts'
import { addCity, addMinaret } from '../shared/city.ts'
import { Batch, placed } from '../shared/kit.ts'
import { addHills } from '../shared/land.ts'
import { lampPool } from '../shared/outdoors.ts'
import { addLantern } from '../shared/props.ts'
import { addColumn, addDome, addMerlons, addVoussoirs, archPanel, archWall, block, within, type Opening } from '../shared/shapes.ts'
import { lampLit, type Gallery, type Side } from './index.ts'
import { BAY, END, GREEN, HAIR, HALF, POSTS } from './layout.ts'

export const TOP = 7.6
/** The walls stand a little back, so that their columns end where the pilgrim is stopped. */
const FACE = HALF + 0.3
export const ARCH: Opening = { half: 2.2, spring: 3, rise: 2.35 }
export const SCREEN_TOP = 0.95
const DOOR: Opening = { half: (HAIR.door.to - HAIR.door.from) / 2, spring: 2, rise: 3.9 }
const STONES: [string, string] = ['#f3e8d6', COLOURS.warm]
const behind = (n: { z: number }) => n.z < -0.9
const foot = (p: { y: number }) => 0.86 + 0.14 * Math.min(1, p.y / 3)

/** Where a piece of wall stands: side -1 is the Kaaba's side, 1 the other. Its front looks into the gallery. */
const onWall = (side: number, z: number, scale: [number, number, number] = [1, 1, 1]): Matrix4 => placed({ x: side * FACE, z, turn: (-side * Math.PI) / 2, scale })
const COLUMN = { shaft: '#e9e4da', trim: COLOURS.marbleDeep }

/** Cornice, a band of diamonds and small blocks along the top. */
function crown(stone: Batch, width: number, at?: Matrix4): void {
  const put = (y: number, z = 0) => ({ at: within(at, { y, z }), skip: behind })
  stone.add(block(width, 0.12, 0.14), COLOURS.marbleDeep, put(5.72))
  stone.add(block(width, 0.12, 0.14), COLOURS.marbleDeep, put(6.42))
  stone.add(block(width, 0.24, 0.34), COLOURS.marbleTrim, put(6.8))
  stone.add(block(width, 0.14, 0.5), COLOURS.marbleDeep, put(7.04))
  stone.add(block(width, 0.2, 0.36), COLOURS.marbleTrim, put(TOP - 0.1))
  const count = Math.max(1, Math.round(width / 0.75))
  for (let i = 0; i < count; i++) {
    stone.add(new PlaneGeometry(0.36, 0.36).rotateZ(Math.PI / 4), i % 2 ? '#7fa59d' : COLOURS.warm, { at: within(at, { x: (i + 0.5) * (width / count) - width / 2, y: 6.13, z: 0.02 }) })
  }
  addMerlons(stone, width, Math.max(1, Math.round(width / 1.2)), 0.6, 0.26, COLOURS.marble, within(at, { y: TOP + 0.08, z: -0.05 }))
}
function pier(stone: Batch, x: number, at?: Matrix4): void {
  addColumn(stone, { x, z: 0 }, ARCH.spring, 0.2, COLUMN, 8, at)
  stone.add(block(0.36, 5.74 - ARCH.spring, 0.2), COLOURS.marbleTrim, { at: within(at, { x, y: ARCH.spring }), skip: behind })
}

/** One arch, 6 m wide, with its lamp. The blind ones also get a painted niche. */
function bay(segments: number): { stone: Batch; glass: Batch } {
  const stone = new Batch(), glass = new Batch()
  stone.add(archWall(BAY, 0, TOP, 0.9, [ARCH], segments), COLOURS.marble, { skip: behind, tone: foot })
  addVoussoirs(stone, ARCH, segments, 0.48, 0.07, STONES)
  crown(stone, BAY)
  pier(stone, -BAY / 2)
  // Low marble screens close the arches.
  stone.add(block(ARCH.half * 2, SCREEN_TOP - 0.1, 0.16), '#e6ddcd', { skip: behind, at: { z: -0.3 } })
  stone.add(block(ARCH.half * 2, 0.1, 0.3), COLOURS.marbleDeep, { skip: behind, at: { y: SCREEN_TOP - 0.1, z: -0.3 } })
  for (let i = 0; i < 5; i++) stone.add(new PlaneGeometry(0.3, 0.3).rotateZ(Math.PI / 4), '#cfc0a6', { at: { x: (i - 2) * 0.84, y: 0.44, z: -0.21 } })
  stone.add(new CylinderGeometry(0.015, 0.015, 0.55, 4, 1, true), COLOURS.goldDeep, { at: { y: 5, z: -0.35 } })
  addLantern(stone, glass, 0.55, { frame: '#b98d2c', glass: '#ffffff' }, placed({ y: 4.35, z: -0.35 }))
  return { stone, glass }
}
function blindNiche(segments: number): Batch {
  const niche = new Batch(), deep = -0.82
  niche.add(archPanel(ARCH, segments), '#ecdcc0', { at: { z: deep }, tone: (p) => 0.7 + 0.3 * Math.max(0, 1 - Math.abs(p.y - 3.6) / 4) - 0.1 * Math.abs(p.x) / ARCH.half })
  niche.add(archPanel({ half: 1.15, spring: 2.5, rise: 1.3 }, 5), '#b8956a', { at: { z: deep + 0.03 }, tone: (p) => 0.76 + 0.07 * p.y })
  niche.add(archPanel({ half: 0.95, spring: 2.45, rise: 1.08 }, 5), '#8d6d4b', { at: { z: deep + 0.06 }, tone: (p) => 0.62 + 0.11 * p.y })
  for (const y of [1.35, 1.95, 2.55]) niche.add(new PlaneGeometry(1.9, 0.05), '#b8956a', { at: { y, z: deep + 0.09 } })
  for (const x of [-0.48, 0, 0.48]) niche.add(new PlaneGeometry(0.05, 2.5), '#b8956a', { at: { x, y: 2.15, z: deep + 0.09 } })
  return niche
}

export function addWalls(g: Gallery): void {
  const { o: { kit, hour, fine, metal, lamps }, walls, sides } = g, segments = fine ? 7 : 4
  const spots = (side: number, from: number, to: number) => Array.from({ length: (to - from) / BAY }, (_, i) => onWall(side, from + (i + 0.5) * BAY))
  // The outside of the mosque is drawn with the same arches, larger and further off.
  const outer = Array.from({ length: fine ? 16 : 12 }, (_, i, a = fine ? 16 : 12) => placed({ x: -31, y: -0.02, z: (i + 0.5 - a / 2) * BAY * 1.7, turn: Math.PI / 2, scale: [1.7, 1.7, 1.7] }))
  const right = spots(1, -24, 42)
  for (const [side, at] of [[sides.left, [...spots(-1, -42, 42), ...outer]], [sides.right, right]] as [Side, Matrix4[]][]) {
    const { stone, glass } = bay(segments)
    side.hold(kit.instances(stone, buildingStone(hour), at, { name: 'arches' }))
    side.hold(kit.instances(glass, new MeshBasicMaterial({ vertexColors: true, color: hour.lampGlass }), at, { name: 'arch-lamps' }))
  }
  // On the side away from the Kaaba the arches are blind.
  sides.right.hold(kit.instances(blindNiche(segments), new MeshBasicMaterial({ vertexColors: true, color: lampLit(hour.interior) }), right, { name: 'niches' }))

  // Plain pieces between the last arches and the ends, and the wide arch of the hair room.
  for (const [side, from, to] of [[-1, 42, END], [-1, -END, -42], [1, 42, END], [1, HAIR.door.to, -24], [1, -END, HAIR.door.from - 0.01]] as const) {
    const at = onWall(side, (from + to) / 2), stone = side < 0 ? sides.left.stone : sides.right.stone
    stone.add(archWall(to - from, 0, TOP, 0.9, [], 1), COLOURS.marble, { at, tone: foot, skip: behind })
    crown(stone, to - from, at)
  }
  pier(sides.left.stone, 0, onWall(-1, -42))
  pier(sides.right.stone, 0, onWall(1, 42))
  const door = onWall(1, (HAIR.door.from + HAIR.door.to) / 2), wide = HAIR.door.to - HAIR.door.from
  sides.right.stone.add(archWall(wide + 0.02, 0, TOP, 0.9, [{ ...DOOR, half: DOOR.half - 0.01 }], segments * 2), COLOURS.marble, { at: door, skip: behind, tone: foot })
  addVoussoirs(sides.right.stone, DOOR, segments * 2, 0.6, 0.09, STONES, door)
  for (const x of [-1, 1]) sides.right.stone.add(block(0.6, DOOR.spring, 0.09), COLOURS.marbleTrim, { at: within(door, { x: x * (DOOR.half + 0.3), z: 0.045 }) })
  // The top band would cross this arch, so here only the cornice goes on.
  sides.right.stone.add(block(wide, 0.24, 0.34), COLOURS.marbleTrim, { at: within(door, { y: 6.8 }), skip: behind })
  sides.right.stone.add(block(wide, 0.14, 0.5), COLOURS.marbleDeep, { at: within(door, { y: 7.04 }), skip: behind })
  sides.right.stone.add(block(wide, 0.2, 0.36), COLOURS.marbleTrim, { at: within(door, { y: TOP - 0.1 }), skip: behind })
  addMerlons(sides.right.stone, wide, 7, 0.6, 0.26, COLOURS.marble, within(door, { y: TOP + 0.08, z: -0.05 }))
  // The hills rise above the low screens, so the arches beside them are closed higher up.
  for (const z of [33, 39, -33, -39]) {
    const at = onWall(-1, z)
    sides.left.stone.add(block(ARCH.half * 2, 1.9, 0.2), '#e6ddcd', { at: within(at, { z: -0.27 }), skip: behind })
    sides.left.stone.add(block(ARCH.half * 2, 0.12, 0.34), COLOURS.marbleDeep, { at: within(at, { y: 1.9, z: -0.27 }), skip: behind })
  }

  // Thin beams carry lamps. There is no ceiling, so the view stays open.
  for (let z = -36; z <= 36; z += 12) {
    walls.add(block(FACE * 2, 0.26, 0.3), '#d9c6a4', { at: { y: TOP - 0.36, z } })
    for (const x of [-4.9, 4.9]) {
      metal.add(new CylinderGeometry(0.02, 0.02, 0.35, 4, 1, true), COLOURS.goldDeep, { at: { x, y: 7.12, z } })
      addLantern(metal, lamps, 0.6, { frame: COLOURS.gold, glass: '#ffffff' }, placed({ x, y: 6.6, z }))
    }
  }
  if (hour.lamps > 0) for (let z = -24; z <= 24; z += 12) lampPool(g.o.glow, { x: 0, z }, 7, 0.32 * hour.lamps)
  for (const end of [1, -1]) addPortal({ stone: (end > 0 ? sides.safa : sides.marwah).stone, room: g.room, fine }, placed({ z: end * END, turn: end > 0 ? Math.PI : 0 }))
}

/** The wall behind each hill, with a tall blind arch for its name and a dome above. */
function addPortal({ stone, room, fine }: { stone: Batch; room: Batch; fine: boolean }, at: Matrix4): void {
  const o: Opening = { half: 4.7, spring: 3.4, rise: 4.3 }, width = FACE * 2 + 1.4, high = 11, segments = fine ? 10 : 6
  stone.add(archWall(width, 0, high, 1.1, [o], segments), COLOURS.marble, { at, skip: behind, tone: foot })
  room.add(archPanel(o, segments), '#e3cfae', { at: within(at, { z: -1 }), tone: (p) => 0.72 + 0.28 * Math.max(0, 1 - Math.hypot(p.x / 6, (p.y - 5) / 5)) })
  addVoussoirs(stone, o, segments, 0.75, 0.14, STONES, at)
  stone.add(block(width, 0.4, 0.8), COLOURS.marbleTrim, { at: within(at, { y: high - 0.9 }), skip: behind })
  stone.add(block(width, 0.18, 1), COLOURS.marbleDeep, { at: within(at, { y: high - 0.5 }), skip: behind })
  for (let i = 0; i < 14; i++) stone.add(new PlaneGeometry(0.6, 0.6).rotateZ(Math.PI / 4), i % 2 ? '#7fa59d' : COLOURS.warm, { at: within(at, { x: (i - 6.5) * 1.12, y: 9.25, z: 0.02 }) })
  addMerlons(stone, width, 13, 0.9, 0.34, COLOURS.marble, within(at, { y: high, z: -0.2 }))
  stone.add(new PlaneGeometry(width, 11).rotateX(-Math.PI / 2), COLOURS.marbleDeep, { at: within(at, { y: high - 0.02, z: -5.5 }) })
  addDome(stone, 4.2, { drum: COLOURS.marbleTrim, dome: COLOURS.dome, tip: COLOURS.gold }, fine ? 20 : 12, within(at, { y: high, z: -5.6 }))
}

/** Square posts in the middle, lower than the camera, with a lamp on top. */
export function addPosts({ o: { things, metal, lamps, shade } }: Gallery): void {
  for (const z of POSTS) {
    const put = (y: number) => ({ at: { y, z } })
    things.add(block(0.8, 0.5, 0.8), COLOURS.marbleDeep, put(0))
    things.add(block(0.72, 0.1, 0.72), COLOURS.marbleTrim, put(0.5))
    things.add(block(0.46, 2, 0.46), COLOURS.marble, put(0.6))
    for (const [y, h, colour] of [[1.05, 0.06, COLOURS.warm], [1.15, 0.2, '#7fa59d'], [1.39, 0.06, COLOURS.warm]] as const) things.add(block(0.49, h, 0.49), colour, put(y))
    things.add(block(0.66, 0.12, 0.66), COLOURS.marbleTrim, put(2.6))
    addLantern(metal, lamps, 0.62, { frame: COLOURS.gold, glass: '#ffffff' }, placed({ y: 3.12, z }))
    const edge = (r: number) => [{ x: -r, z: z - r }, { x: -r, z: z + r }, { x: r, z: z + r }, { x: r, z: z - r }]
    shade.fade(edge(0.4), edge(1.2), 0.4)
  }
}

/** Green lamps on both walls from one marker to the other, brightest at the two ends. */
export function addGreenLights({ o: { lamps, ground, glow, hour }, sides }: Gallery): void {
  const middle = (GREEN.from + GREEN.to) / 2, long = GREEN.to - GREEN.from, green = '#35c481'
  const front = (n: { z: number }) => n.z < 0.5
  for (const side of [-1, 1]) {
    const { stone } = side < 0 ? sides.left : sides.right
    for (const z of [GREEN.from, GREEN.to]) {
      const at = onWall(side, z)
      stone.add(block(0.62, 2.5, 0.12), '#4b5a55', { at: within(at, { y: ARCH.spring + 0.12, z: 0.13 }) })
      lamps.add(block(0.4, 2.26, 0.12), green, { at: within(at, { y: ARCH.spring + 0.24, z: 0.2 }), skip: front })
    }
    const at = onWall(side, middle)
    stone.add(block(long, 0.3, 0.1), '#4b5a55', { at: within(at, { y: 5.94, z: 0.05 }) })
    lamps.add(block(long, 0.17, 0.1), green, { at: within(at, { y: 6.005, z: 0.12 }), skip: front })
    ground.add(new PlaneGeometry(0.42, long).rotateX(-Math.PI / 2), '#2fa36b', { at: { x: side * (HALF - 0.25), y: 0.016, z: middle } })
    const x0 = side * (HALF - 0.05), x1 = side * (HALF - 2.4)
    glow.fade([{ x: x0, z: GREEN.from }, { x: x0, z: GREEN.to }], [{ x: x1, z: GREEN.from }, { x: x1, z: GREEN.to }], 0.16 + 0.3 * hour.lamps, [0.16, 0.7, 0.4], false)
  }
  for (const z of [GREEN.from, GREEN.to]) ground.add(new PlaneGeometry(HALF * 2, 0.3).rotateX(-Math.PI / 2), '#2fa36b', { at: { y: 0.014, z } })
}

/** Paving, the outer wall of the mosque with its minarets on the Kaaba's side, and the town. */
export function addOutside({ o: { ground, far, lamps, hour, fine }, room, walls }: Gallery): void {
  const lay = (x0: number, x1: number, z: number, y: number, colour: string) =>
    ground.add(new PlaneGeometry(x1 - x0, z * 2, 1, 1).rotateX(-Math.PI / 2), colour, { at: { x: (x0 + x1) / 2, y } })
  lay(-260, 260, 260, -0.12, '#cbb899')
  lay(-31, -FACE - 0.2, 84, -0.06, '#ece7dc')
  lay(FACE + 0.2, 26, 84, -0.06, '#dccfb8')
  for (let z = -78; z <= 78; z += 6) ground.add(new PlaneGeometry(23, 0.14).rotateX(-Math.PI / 2), '#cdbfa6', { at: { x: -19.4, y: -0.04, z } })
  for (const x of [-13, -19, -25]) ground.add(new PlaneGeometry(0.14, 168).rotateX(-Math.PI / 2), '#cdbfa6', { at: { x, y: -0.04 } })
  // Shaded halls behind the outer arches, and a roof with domes.
  const long = (fine ? 16 : 12) * BAY * 1.7
  room.add(new PlaneGeometry(long, 12.9, 24, 4).rotateY(Math.PI / 2), '#cdb78f', { at: { x: -36, y: 6.4 }, tone: (p) => 0.62 + 0.3 * Math.max(0, 1 - Math.abs(p.y) / 6) })
  walls.add(new PlaneGeometry(14, long).rotateX(-Math.PI / 2), COLOURS.marbleDeep, { at: { x: -38, y: 12.9 } })
  for (let i = 0; i < 7; i++) addDome(far, 3.4, { drum: COLOURS.marbleTrim, dome: COLOURS.dome, tip: COLOURS.gold }, fine ? 14 : 8, placed({ x: -38, y: 12.9, z: (i - 3) * 20.4 }))
  const tower = { wall: COLOURS.marble, trim: COLOURS.marbleTrim, dome: COLOURS.dome, tip: COLOURS.gold }
  for (const z of [-62, -22, 26, 66]) addMinaret(far, lamps, hour, 44, tower, fine ? 10 : 6, placed({ x: -48, z }))

  addCity(far, lamps, { hour, seed: 17, count: fine ? 62 : 34, from: 72, to: 118, low: 11, high: 30, open: ({ x, z }) => x < -30 && Math.abs(z) < 70 })
  addCity(far, lamps, { hour, seed: 5, count: fine ? 16 : 10, from: 44, to: 60, low: 9, high: 17, open: ({ x, z }) => x < 24 || Math.abs(z) > 48 })
  const steps = fine ? 72 : 40
  addHills(far, { radius: 150, height: 34, swing: 14, seed: 6, colour: '#a58f78', steps })
  addHills(far, { radius: 196, height: 52, swing: 16, seed: 11, colour: '#b3a08d', steps })
}
